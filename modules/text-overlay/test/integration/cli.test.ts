import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

const moduleRoot = path.resolve(__dirname, "../..");

interface CliResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

function runCli(...args: string[]): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn("pnpm", ["cli", ...args], { cwd: moduleRoot });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += String(chunk)));
    child.stderr.on("data", (chunk) => (stderr += String(chunk)));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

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
