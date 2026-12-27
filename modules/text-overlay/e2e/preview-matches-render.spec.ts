import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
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

const WIDTH = 1280;
const HEIGHT = 720;

/**
 * Every overlay type on frame 0, each in its own part of the picture. The
 * bottom is empty, because the player draws its controls there.
 */
const PROJECT = `project:
  name: All types
  resolution: [${WIDTH}, ${HEIGHT}]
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
`;

const REGIONS: Record<string, Region> = {
  callout: { x: 0, y: 0, width: 640, height: 180 },
  "lower-third": { x: 800, y: 0, width: 480, height: 260 },
  code: { x: 0, y: 180, width: 500, height: 320 },
  title: { x: 500, y: 260, width: 300, height: 220 },
  parameter: { x: 860, y: 270, width: 420, height: 230 },
};

/** Letters have slightly different edges in the two browsers. */
const EDGE_TOLERANCE = 60;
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
  const drawn = countPixels(rendered, ({ alpha }) => alpha > 200, region);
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

test("the preview draws every overlay type as a render does", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const images = await createRenderer(directory).render(
    PROJECT,
    "--format=png-sequence",
    "--range=0-0"
  );
  const [image] = fs.readdirSync(images);
  const rendered = readRgba(path.join(images, image), 0);

  await page.setViewportSize({ width: WIDTH, height: HEIGHT });
  await openEditor(page, PROJECT);
  // The highlighted code is the last thing to appear
  await expect(page.locator("pre.shiki")).toBeVisible();
  // Show the player at the video's own size, over the rest of the page
  await page.addStyleTag({
    content: `.aspect-video {
      position: fixed; inset: 0; z-index: 1000; border-radius: 0 !important;
      width: ${WIDTH}px !important; height: ${HEIGHT}px !important;
    }`,
  });
  await expect
    .poll(async () => (await page.locator("pre.shiki").boundingBox())?.x)
    .toBeCloseTo(60 + 32, 0);
  const screenshot = path.join(directory, "preview.png");
  await page.screenshot({ path: screenshot });
  const preview = readRgba(screenshot, 0);

  for (const [type, region] of Object.entries(REGIONS)) {
    expect
      .soft(differentShare(rendered, preview, region), type)
      .toBeLessThan(MAX_DIFFERENT_SHARE);
  }
  if (test.info().errors.length > 0) {
    await test.info().attach("preview", { path: screenshot });
    await test.info().attach("render", { path: path.join(images, image) });
  }
});
