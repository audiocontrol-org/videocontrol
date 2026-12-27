import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as yaml from "js-yaml";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COMPOSITION_ID } from "@/composition/video-settings";
import { parseProject, parseYaml } from "@/parser/parse";
import { SAMPLE_PROJECT } from "@/sample-project";
import {
  countFrames,
  countPixels,
  pixelAt,
  readCodec,
  readProfile,
  readRgba,
  type Pixel,
  type RgbaFrame,
} from "./media";
import { createRenderer } from "./render-cli";
import { runCli, runInModule } from "./run-cli";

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

beforeAll(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), "to-"));
  ({ render } = createRenderer(directory));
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

it.concurrent("a render stops when code cannot be highlighted", async () => {
  // Straight to Remotion, as from Remotion Studio, so that nothing checks that
  // the code is text. The names are known, so only highlighting itself fails.
  const project = parseProject(TINY.replace("type: title", "type: code"));
  const [overlay] = project.overlays;
  const props = path.join(directory, "not-text.json");
  fs.writeFileSync(
    props,
    JSON.stringify({
      project: { ...project, overlays: [{ ...overlay, title: 42 }] },
    })
  );
  const output = path.join(directory, "not-text.mov");

  const { code, stdout, stderr } = await runInModule("pnpm", [
    "exec",
    "remotion",
    "render",
    COMPOSITION_ID,
    output,
    `--props=${props}`,
  ]);

  expect(code).toBe(1);
  expect(stdout + stderr).toContain("Overlay tiny: cannot highlight code");
  expect(stdout + stderr).not.toContain("Shiki has no");
  expect(fs.existsSync(output)).toBe(false);
});

describe.concurrent("a section enters like an overlay", () => {
  const FRAMES = 12;

  /** Render a section that enters over 12 frames, in a panel that does not. */
  const enter = (transition: string) =>
    render(
      `project:
  name: Section
  resolution: [640, 480]
overlays:
  - type: lower-third
    in: 0
    out: 30
    position: [20, 200]
    fontSize: 40
    transition: { in: cut, out: cut }
    sections:
      - text: HHHHHHHHHH
        transition: { in: ${transition}, duration: 0.4 }
`,
      "--concurrency=2"
    );

  /** The box around the bright pixels. */
  function inkBox(frame: RgbaFrame) {
    const xs: number[] = [];
    const ys: number[] = [];
    countPixels(frame, (pixel, x, y) => {
      // The amber bar beside the panel is not text
      const isText = brightInk(pixel) && pixel.blue > 150;
      if (isText) {
        xs.push(x);
        ys.push(y);
      }
      return isText;
    });
    return { right: Math.max(...xs), top: Math.min(...ys) };
  }

  it("slides 100 pixels and slows down", async () => {
    const video = await enter("slide-up");
    const { top } = inkBox(readRgba(video, FRAMES));

    // A quarter of the way in time leaves 0.75 cubed of the distance
    const offset = inkBox(readRgba(video, FRAMES / 4)).top - top;
    expect(Math.abs(offset - 100 * 0.75 ** 3)).toBeLessThanOrEqual(1.5);
  });

  it("types 20 characters a second and keeps the size of its panel", async () => {
    const video = await enter("typewriter");
    const [typing, done] = [6, 20].map((frame) => readRgba(video, frame));
    const panel = (frame: RgbaFrame) => countPixels(frame, opaque);

    // 4 of its 10 letters after 6 frames, which start 50 pixels from the left
    const share = (inkBox(typing).right - 50) / (inkBox(done).right - 50);
    expect(Math.abs(share - 0.4)).toBeLessThan(0.03);
    expect(panel(typing)).toBe(panel(done));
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
