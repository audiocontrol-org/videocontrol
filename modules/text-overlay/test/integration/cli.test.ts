import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import packageJson from "../../package.json";
import { runCli } from "./run-cli";

const TINY_PROJECT = `project:
  name: Tiny
  resolution: [320, 180]
overlays:
  - id: tiny
    type: title
    title: Tiny
    in: 0
    out: 12
`;

let directory: string;

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), "text-overlay-cli-"));
});

afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(directory, { recursive: true, force: true });
});

it("init, then validate, succeeds", async () => {
  const project = path.join(directory, "project.yaml");

  const init = await runCli("init", "-o", project);
  expect(init.code, init.stderr).toBe(0);
  expect(init.stdout).toContain(`pnpm cli validate ${project}`);

  const validate = await runCli("validate", project);
  expect(validate.code, validate.stderr).toBe(0);
  expect(validate.stdout).toContain("Validation passed");

  const written = fs.readFileSync(project, "utf-8");
  expect(init.stdout + validate.stdout + written).not.toMatch(/textoverlay/i);
});

it("init refuses to overwrite an existing file", async () => {
  const project = path.join(directory, "project.yaml");
  fs.writeFileSync(project, "my own work\n");

  const result = await runCli("init", "-o", project);

  expect(result.code).toBe(1);
  expect(result.stderr).toContain(`File already exists: ${project}`);
  expect(fs.readFileSync(project, "utf-8")).toBe("my own work\n");
});

it("validate exits 1 and names a misspelled key", async () => {
  const project = path.join(directory, "project.yaml");
  fs.writeFileSync(project, TINY_PROJECT.replace("title: Tiny", "titel: Tiny"));

  const result = await runCli("validate", project);

  expect(result.code).toBe(1);
  expect(result.stderr).toContain('Overlay tiny: Unknown key "titel"');
});

const UNKNOWN_NAMES = [
  ["language", "syntax: nope", 'syntax: Shiki has no language "nope"'],
  ["theme", "theme: nope", 'theme: Shiki has no theme "nope"'],
];

it.each(
  ["validate", "render"].flatMap((command) =>
    UNKNOWN_NAMES.map((names) => [command, ...names])
  )
)("%s exits 1 for an unknown code %s", async (command, _kind, setting, problem) => {
  const project = path.join(directory, "project.yaml");
  fs.writeFileSync(
    project,
    TINY_PROJECT.replace("type: title", `type: code\n    ${setting}`)
  );

  const result = await runCli(command, project);

  expect(result.code).toBe(1);
  expect(result.stderr).toContain(`Overlay tiny, ${problem}`);
  expect(result.stdout).not.toMatch(/Validation passed|Bundling/);
});

it.each(["validate", "render"])(
  "%s explains that it cannot read a project",
  async (command) => {
    // A directory exists, but cannot be read as a file
    const result = await runCli(command, directory);

    expect(result.code).toBe(1);
    expect(result.stderr).toMatch(/^Error: EISDIR/m);
    expect(result.stderr).not.toMatch(/^\s+at /m);
  }
);

it("render explains that it cannot write its temporary file", async () => {
  const project = path.join(directory, "project.yaml");
  fs.writeFileSync(project, TINY_PROJECT);
  // tsx, which runs the CLI, needs its own directory there to start
  const temporary = path.join(directory, "read-only");
  fs.mkdirSync(path.join(temporary, `tsx-${os.userInfo().uid}`), {
    recursive: true,
  });
  fs.chmodSync(temporary, 0o555);
  vi.stubEnv("TMPDIR", temporary);

  try {
    const output = path.join(directory, "output.mov");
    const result = await runCli("render", project, "-o", output);

    expect(result.code).toBe(1);
    expect(result.stderr).toMatch(/^Error: EACCES.*remotion-props-/m);
    expect(result.stderr).not.toMatch(/^\s+at /m);
  } finally {
    fs.chmodSync(temporary, 0o755);
  }
});

it("templates documents title, not text", async () => {
  const result = await runCli("templates");
  expect(result.code, result.stderr).toBe(0);

  const templates = new Map(
    result.stdout.split("📦 ").map((part) => [part.split("\n")[0], part])
  );
  for (const name of ["title", "lower-third", "callout", "code"]) {
    expect(templates.get(name), name).toMatch(/• title\b/);
    expect(templates.get(name), name).not.toMatch(/• text\b/);
  }
  // Accepted in a project, but nothing reads them
  expect(result.stdout).not.toMatch(/• (font|showLineNumbers)\b/);
});

it("prints the version of its package", async () => {
  const result = await runCli("--version");
  expect(result.code, result.stderr).toBe(0);
  expect(result.stdout.trim().split("\n").at(-1)).toBe(packageJson.version);
});

it("help calls the command by the name that runs it", async () => {
  const result = await runCli("render", "--help");
  expect(result.code, result.stderr).toBe(0);
  expect(result.stdout).toContain("Usage: pnpm cli render");
});

it.each([
  ["--format", "mp4", "Allowed choices are prores, png-sequence, webm"],
  ["--format", "", "Allowed choices are prores, png-sequence, webm"],
  ["--concurrency", "abc", "whole number, 1 or greater"],
  ["--concurrency", "4x", "whole number, 1 or greater"],
  ["--concurrency", "0", "whole number, 1 or greater"],
  ["--concurrency", "", "whole number, 1 or greater"],
])("render rejects %s=%s", async (option, value, explanation) => {
  const project = path.join(directory, "project.yaml");
  const output = path.join(directory, "output.mov");
  fs.writeFileSync(project, TINY_PROJECT);

  const result = await runCli(
    "render",
    project,
    "-o",
    output,
    `${option}=${value}`
  );

  expect(result.code).toBe(1);
  expect(result.stderr).toContain(option);
  expect(result.stderr).toContain(`'${value}' is invalid`);
  // The message may be wrapped
  expect(result.stderr.replace(/\s+/g, " ")).toContain(explanation);
  expect(result.stdout + result.stderr).not.toContain("Bundling");
  expect(fs.existsSync(output)).toBe(false);
});

it.each(["abc", "1.0junk-2.0", "10-5", "0-12", ""])(
  "render rejects an invalid range: %j",
  async (range) => {
    const project = path.join(directory, "project.yaml");
    const output = path.join(directory, "output.mov");
    fs.writeFileSync(project, TINY_PROJECT);

    const result = await runCli(
      "render",
      project,
      "-o",
      output,
      `--range=${range}`
    );

    expect(result.code).toBe(1);
    expect(result.stderr).toContain(`Invalid range "${range}"`);
    expect(result.stdout + result.stderr).not.toContain("Bundling");
    expect(fs.existsSync(output)).toBe(false);
  }
);
