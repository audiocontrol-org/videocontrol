import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as yaml from "js-yaml";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SAMPLE_PROJECT } from "@/cli/commands/init";
import { parseProject, parseYaml } from "@/parser/parse";
import {
  countFrames,
  countPixels,
  pixelAt,
  readCodec,
  readProfile,
  readRgba,
  type Pixel,
} from "./media";
import { createRenderer } from "./render-cli";
import { runCli } from "./run-cli";

const TINY = fs.readFileSync(
  path.resolve(__dirname, "../fixtures/tiny.yaml"),
  "utf-8"
);

/**
 * The fade lasts 60 frames from frame 30, so every frame after 30 has its own
 * opacity: (frame - 30) / 60.
 */
const FADE = `project:
  name: Fade
  resolution: [320, 180]
  duration: "0:02"
overlays:
  - id: fade
    type: title
    title: Tiny
    in: 30
    out: 60
    transition:
      in: fade
      out: cut
      duration: 2
`;

const opaque = (pixel: Pixel): boolean => pixel.alpha >= 250;

/**
 * Opaque and bright, as letters and syntax colors are. The panels behind the
 * callout and code text are opaque too, but dark.
 */
const brightInk = (pixel: Pixel): boolean =>
  opaque(pixel) && Math.max(pixel.red, pixel.green, pixel.blue) > 150;

let directory: string;
let render: ReturnType<typeof createRenderer>["render"];
let attempt: ReturnType<typeof createRenderer>["attempt"];

beforeAll(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), "to-"));
  ({ render, attempt } = createRenderer(directory));
});

afterAll(() => {
  fs.rmSync(directory, { recursive: true, force: true });
});

describe.concurrent.each([
  { format: "prores", codec: "prores", profile: "4444" },
  { format: "webm", codec: "vp9", profile: "Profile 0" },
])("a 20 frame project with a title on frames 0 to 10, as $format", (expected) => {
  let shared: Promise<string> | undefined;
  const tiny = () =>
    (shared ??= render(TINY, `--format=${expected.format}`, "--concurrency=2"));

  it("has the format's codec and the project's size", async () => {
    const video = await tiny();

    expect(readCodec(video)).toBe(expected.codec);
    expect(readProfile(video)).toBe(expected.profile);
    expect(readRgba(video, 0)).toMatchObject({ width: 320, height: 180 });
  });

  it("exports the explicit duration", async () => {
    expect(countFrames(await tiny())).toBe(20);
  });

  it("has real transparency", async () => {
    const frame = readRgba(await tiny(), 5);

    const right = frame.width - 1;
    const bottom = frame.height - 1;
    for (const [x, y] of [[0, 0], [right, 0], [0, bottom], [right, bottom]]) {
      expect(pixelAt(frame, x, y).alpha, `corner ${x},${y}`).toBe(0);
    }
    expect(countPixels(frame, opaque)).toBeGreaterThanOrEqual(50);
  });

  it("is empty after the overlay ends", async () => {
    const frame = readRgba(await tiny(), 15);

    expect(countPixels(frame, (pixel) => pixel.alpha !== 0)).toBe(0);
  });
});

describe.concurrent("--range 45-49", () => {
  it("renders a generated project", async () => {
    const project = path.join(directory, "generated.yaml");
    const init = await runCli("init", "-o", project);
    expect(init.code, init.stderr).toBe(0);
    const validate = await runCli("validate", project);
    expect(validate.code, validate.stderr).toBe(0);

    const video = await render(
      fs.readFileSync(project, "utf-8"),
      "--range=45-49"
    );

    expect(countFrames(video)).toBe(5);
  });

  it("renders the frames the range names, including the last", async () => {
    const video = await render(FADE, "--range=45-49", "--concurrency=2");

    expect(countFrames(video)).toBe(5);
    for (let index = 0; index < 5; index++) {
      const { data } = readRgba(video, index);
      let strongest = 0;
      for (let offset = 3; offset < data.length; offset += 4) {
        strongest = Math.max(strongest, data[offset]);
      }
      // Neighboring frames are more than 4 apart
      const expected = (255 * (45 + index - 30)) / 60;
      expect(
        Math.abs(strongest - expected),
        `output frame ${index}: alpha ${strongest}, expected ${expected}`
      ).toBeLessThan(2);
    }
  });
});

describe.concurrent("shows the sample's text", () => {
  const sample = parseProject(SAMPLE_PROJECT);

  /**
   * Render the middle frame of an overlay, from the sample and from a copy
   * whose title for that overlay is a single space. No other overlay may be on
   * that frame, so any difference comes from the title.
   */
  async function withAndWithoutTitle(id: string) {
    const overlay = sample.overlays.find((candidate) => candidate.id === id);
    if (!overlay) {
      throw new Error(`The sample has no overlay "${id}"`);
    }
    const middle = Math.floor((overlay.inFrame + overlay.outFrame) / 2);
    const onScreen = sample.overlays.filter(
      (candidate) => candidate.inFrame <= middle && middle < candidate.outFrame
    );
    expect(onScreen.map((candidate) => candidate.id)).toEqual([id]);

    const copy = parseYaml(SAMPLE_PROJECT);
    for (const candidate of copy.overlays) {
      if (candidate.id === id) {
        candidate.title = " ";
      }
    }

    const range = `--range=${middle}-${middle}`;
    const [original, blank] = await Promise.all(
      [SAMPLE_PROJECT, yaml.dump(copy)].map(async (project) =>
        readRgba(await render(project, range, "--concurrency=1"), 0)
      )
    );
    return { original, blank };
  }

  it.each([
    ["title", "intro-title"],
    ["callout", "highlight"],
    ["code", "code-example"],
  ])("shows the %s text", async (_name, id) => {
    const { original, blank } = await withAndWithoutTitle(id);
    const added = (matches: (pixel: Pixel) => boolean): number =>
      countPixels(original, matches) - countPixels(blank, matches);

    expect(added(opaque)).toBeGreaterThanOrEqual(500);
    // A panel behind the text grows with the title even if no letters are
    // drawn, so look for the letters themselves too
    expect(added(brightInk)).toBeGreaterThanOrEqual(100);
  });
});

describe.concurrent("code that cannot be highlighted", () => {
  it.each([
    ["language", "bad-syntax", "syntax: not-a-language", "not-a-language"],
    ["theme", "bad-theme", "theme: not-a-theme", "not-a-theme"],
  ])("fails the render for an unknown %s", async (kind, id, setting, name) => {
    const project = `project:
  name: Broken code
  resolution: [320, 180]
overlays:
  - id: ${id}
    type: code
    title: const a = 1;
    in: 0
    out: 5
    ${setting}
`;

    const { result, output } = await attempt(project);

    expect(result.code).toBe(1);
    const messages = result.stdout + result.stderr;
    expect(messages).toContain(`Overlay ${id}: cannot highlight code`);
    expect(messages).toContain(name);
    expect(fs.existsSync(output), `no ${kind}, so no video`).toBe(false);
  });
});
