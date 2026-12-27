import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { COMPOSITION_CLASS } from "@/composition/isolation";
import {
  countPixels,
  pixelAt,
  readRgba,
  type Pixel,
  type Region,
  type RgbaFrame,
} from "../test/integration/media";
import { createRenderer } from "../test/integration/render-cli";
import { openEditor } from "./open-editor";

interface Scenario {
  name: string;
  width: number;
  height: number;
  /** The frames to compare, and the number of frames in the project */
  compared: number[];
  frames: number;
  project: string;
  /**
   * The part of the picture that belongs to each overlay. The bottom belongs
   * to none, because the player draws its controls there.
   */
  regions: Record<string, Region>;
}

/** Every overlay type, at rest. */
const AT_REST: Scenario = {
  name: "every overlay type",
  width: 1280,
  height: 720,
  compared: [0],
  frames: 30,
  project: `project:
  name: All types
  resolution: [1280, 720]
defaults:
  transition: { in: cut, out: cut }
overlays:
  - type: callout
    title: Callout
    in: 0
    out: 30
    fontSize: 48
    position: [60, 40]
    arrow: true
    arrow_target: [420, 60]
  - type: lower-third
    title: Speaker
    in: 0
    out: 30
    position: top-right
    subtitle: A subtitle
  - type: code
    title: |
      const a: number = 1;
      // second line
    in: 0
    out: 30
    fontSize: 24
    position: [60, 200]
  - type: title
    title: Title
    subtitle: Subtitle
    in: 0
    out: 30
    fontSize: 70
  - type: parameter
    label: Gain
    value: "-6.2"
    unit: dB
    in: 0
    out: 30
    position: [900, 300]
`,
  regions: {
    callout: { x: 0, y: 0, width: 640, height: 180 },
    "lower-third": { x: 800, y: 0, width: 480, height: 260 },
    code: { x: 0, y: 180, width: 500, height: 320 },
    title: { x: 500, y: 260, width: 300, height: 220 },
    parameter: { x: 860, y: 270, width: 420, height: 230 },
  },
};

/**
 * Every overlay type and three sections. All enter in the first 10 frames and
 * leave in the last 10, and one frame of each is compared. On frame 4, the
 * typewriter needs the right frame rate: it has typed 6 letters at 12 fps, but
 * only 1 at 60 fps.
 */
const IN_TRANSITION: Scenario = {
  name: "transitions and sections",
  width: 960,
  height: 640,
  compared: [4, 22],
  frames: 26,
  project: `project:
  name: Transitions
  resolution: [960, 640]
  framerate: 12
defaults:
  transition: { in: cut, out: cut, duration: 0.833 }
overlays:
  - type: callout
    title: Callout
    in: 0
    out: 26
    fontSize: 40
    position: [60, 40]
    transition: { in: slide-left, out: slide-up, duration: 0.833 }
  - type: lower-third
    title: Speaker
    in: 0
    out: 26
    position: top-right
    transition: { in: cut, out: slide-right, duration: 0.833 }
    sections:
      - text: Fading line
        transition: { in: fade, duration: 0.833 }
      - text: Sliding line
        transition: { in: slide-up, duration: 0.833 }
      - text: Typewriter line
        transition: { in: typewriter }
  - type: code
    title: |
      const a = 1;
      // second line
    in: 0
    out: 26
    fontSize: 22
    position: [40, 180]
    transition: { in: slide-right, out: fade, duration: 0.833 }
  - type: title
    title: Typewriter
    in: 0
    out: 26
    fontSize: 50
    transition: { in: typewriter, out: fade, duration: 0.833 }
  - type: parameter
    label: Gain
    value: "-6.2"
    unit: dB
    in: 0
    out: 26
    position: [680, 320]
    transition: { in: fade, out: slide-down, duration: 0.833 }
`,
  regions: {
    callout: { x: 0, y: 0, width: 480, height: 150 },
    "lower-third": { x: 560, y: 0, width: 400, height: 280 },
    code: { x: 0, y: 170, width: 340, height: 230 },
    title: { x: 340, y: 270, width: 300, height: 100 },
    parameter: { x: 660, y: 300, width: 300, height: 190 },
  },
};

/** Letters have slightly different edges in the two browsers. */
const EDGE_TOLERANCE = 30;
const MAX_DIFFERENT_SHARE = 0.01;

/** How a pixel looks in front of the preview's black background. */
function onBlack({ red, green, blue, alpha }: Pixel): number[] {
  return [red, green, blue].map((channel) => (channel * alpha) / 255);
}

/** Share of the drawn pixels of a region that differ between two frames. */
function differentShare(
  rendered: RgbaFrame,
  preview: RgbaFrame,
  region: Region
): number {
  const drawn = countPixels(rendered, ({ alpha }) => alpha > 60, region);
  if (drawn < 500) {
    throw new Error(`The render has only ${drawn} drawn pixels in the region`);
  }
  const different = countPixels(
    rendered,
    (pixel, x, y) => {
      const other = onBlack(pixelAt(preview, x, y));
      return onBlack(pixel).some(
        (channel, index) => Math.abs(channel - other[index]) > EDGE_TOLERANCE
      );
    },
    region
  );
  return different / drawn;
}

let directory: string;

test.beforeAll(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), "to-preview-"));
});

test.afterAll(() => {
  fs.rmSync(directory, { recursive: true, force: true });
});

/** Show the player at the video's own size, over the rest of the page. */
async function showFullSize(page: Page, { width, height }: Scenario) {
  await page.addStyleTag({
    content: `.aspect-video {
      position: fixed; inset: 0; z-index: 1000; border-radius: 0 !important;
      width: ${width}px !important; height: ${height}px !important;
    }`,
  });
  // The player scales the composition some time after its own size changes
  await expect
    .poll(async () =>
      (await page.locator(`.${COMPOSITION_CLASS}`).boundingBox())?.width
    )
    .toBe(width);
}

/** Click the seek bar, which is at the bottom and 12 pixels from each side. */
async function seek(
  page: Page,
  { width, height, frames }: Scenario,
  frame: number
) {
  const margin = 12;
  const share = frame / (frames - 1);
  await page.mouse.click(margin + (width - 2 * margin) * share, height - 17);
}

for (const scenario of [AT_REST, IN_TRANSITION]) {
  test(`the preview draws ${scenario.name} as a render does`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const { width, height, compared, project, regions } = scenario;
    const [first, last] = [Math.min(...compared), Math.max(...compared)];
    const images = await createRenderer(
      fs.mkdtempSync(path.join(directory, "render-"))
    ).render(project, "--format=png-sequence", `--range=${first}-${last}`);
    const imageNames = fs.readdirSync(images).sort();

    await page.setViewportSize({ width, height });
    await openEditor(page, project);
    await expect(page.locator(`.${COMPOSITION_CLASS}`)).toBeVisible();
    await showFullSize(page, scenario);
    for (const frame of compared) {
      if (frame > 0) await seek(page, scenario, frame);
      // The highlighted code is the last thing to appear
      await expect(page.locator("pre.shiki")).toBeVisible();
      const screenshot = test.info().outputPath(`preview-${frame}.png`);
      await page.screenshot({ path: screenshot });
      const preview = readRgba(screenshot, 0);
      const image = path.join(images, imageNames[frame - first]);
      const rendered = readRgba(image, 0);

      for (const [type, region] of Object.entries(regions)) {
        expect
          .soft(
            differentShare(rendered, preview, region),
            `${type} on frame ${frame}`
          )
          .toBeLessThan(MAX_DIFFERENT_SHARE);
      }
      if (test.info().errors.length > 0) {
        await test.info().attach(`preview-${frame}`, { path: screenshot });
        await test.info().attach(`render-${frame}`, { path: image });
      }
    }
  });
}
