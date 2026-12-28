import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  PANEL,
  capturePicture,
  collectDownloads,
  disableRandomEffects,
  inPicture,
  loadTone,
  logMeasured,
  onGlass,
  openApp,
  pictureSize,
  savedRecording,
  setSlider,
  startButton,
  stopButton,
  waitForPictures,
} from '@/e2e/helpers/app'
import {
  averageFrame,
  decodeFrames,
  difference,
  frameDifference,
  largestBlockDifference,
  largestLineDifference,
  litShare,
  regionStats,
} from '@/e2e/helpers/media'
import type { Frame, Region } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'

/** Silence leaves only the film effects moving. */
const SILENCE = makeWav({
  seconds: 30,
  leftHz: 220,
  rightHz: 220,
  amplitude: 0,
})

/**
 * 128 samples per wave, the size of the audio engine's blocks, so that the
 * waveform looks the same in every frame.
 */
const STEADY_TONE = makeWav({
  seconds: 30,
  leftHz: 375,
  rightHz: 375,
  amplitude: 0.8,
})
/** The middle of the glass, in shares of it. */
const TRACE_AREA: Region = { x: 0.25, y: 0.35, width: 0.5, height: 0.3 }

/** Areas without a trace or an edge, in pixels of the photo. */
const AREAS: { name: string; area: Region }[] = [
  { name: 'dark screen', area: { x: 430, y: 372, width: 58, height: 58 } },
  { name: 'panel', area: PANEL },
]

const LOOKS: { name: string; grain: string; colorFade: string }[] = [
  { name: 'grain', grain: '0.4', colorFade: '0' },
  // More grain would differ between any two frames by almost the limit
  { name: 'grain and color fade', grain: '0.5', colorFade: '0.5' },
]

/** Brightness levels out of 255 by which the two pictures may differ. */
const MAX_LEVEL_DIFFERENCE = 5
/** Divides both sides of the picture, and is large enough to even out grain. */
const BLOCK_SIZE = 120
/** Grain that is plainly there. Without it, dark areas measure below 1. */
const MIN_GRAIN = 2

/**
 * How many frames to measure for looks with grain, which is new in each frame.
 * Their mean shows what stays, and one frame alone is sometimes far off. A fault
 * in only a few of the frames is made smaller by the mean, and may pass.
 */
const GRAINY_FRAMES = 12

/** How far around an edge to compare single lines of pixels. */
const EDGE_REACH = 8
/**
 * Grain and compression give up to 5 in the mean of the frames. A shift by 1
 * pixel gives 45 or more, and a blur of 1 pixel 19 or more.
 */
const MAX_EDGE_DIFFERENCE = 7
/**
 * The share of pixels that may differ plainly when a trace is on the screen.
 * Compression alone gives 0.006.
 */
const MAX_TRACE_DIFFERENCE = 0.01

/** Two sharp yellow edges on the panel, in pixels of the photo. */
const UPRIGHT_EDGE: Region = { x: 1508, y: 500, width: 0, height: 260 }
const LEVEL_EDGE: Region = { x: 300, y: 49, width: 500, height: 0 }

/** Compares the pixels across an upright and a level edge in the photo. */
function edgeDifference(a: Frame, b: Frame): number {
  const upright = inPicture(a, UPRIGHT_EDGE)
  const level = inPicture(a, LEVEL_EDGE)
  const across = 2 * EDGE_REACH
  return Math.max(
    largestLineDifference(
      a,
      b,
      { ...upright, x: Math.round(upright.x) - EDGE_REACH, width: across },
      'columns'
    ),
    largestLineDifference(
      a,
      b,
      { ...level, y: Math.round(level.y) - EDGE_REACH, height: across },
      'rows'
    )
  )
}

test.beforeEach(async ({ page }) => {
  await openApp(page)
  await disableRandomEffects(page)
  await page.keyboard.press('1')
})

/** Records, and returns frames that the page showed meanwhile and recorded. */
async function recordAndCapture(
  page: Page,
  count: number
): Promise<{ shown: Frame[]; recorded: Frame[] }> {
  const downloads = collectDownloads(page)
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await waitForPictures(page, 24)
  const shown: Frame[] = []
  while (shown.length < count) {
    // A new picture each time, because the grain is new only then
    await waitForPictures(page, 1)
    shown.push(await capturePicture(page))
  }
  // Otherwise the trace may have faded from the page already
  await expect(stopButton(page)).toBeVisible()
  await stopButton(page).click()
  const file = await savedRecording(page, downloads, test.info())
  return { shown, recorded: decodeFrames(file, 0.5, count) }
}

function expectSamePicture(shownFrames: Frame[], frames: Frame[]): void {
  const shown = averageFrame(shownFrames)
  const recorded = averageFrame(frames)
  expect([shown.width, shown.height]).toEqual([recorded.width, recorded.height])
  const blocks = largestBlockDifference(shown, recorded, BLOCK_SIZE)
  const edges = edgeDifference(shown, recorded)
  logMeasured(`largest difference in blocks ${blocks}, at the edges ${edges}`)
  expect(blocks).toBeLessThan(MAX_LEVEL_DIFFERENCE)
  expect(edges).toBeLessThan(MAX_EDGE_DIFFERENCE)
}

/** How much an area varies by what each frame adds to a plain picture. */
function meanAddedDeviation(
  frames: Frame[],
  plain: Frame,
  area: Region
): number {
  const deviations = frames.map(
    (frame) =>
      regionStats(difference(frame, plain), inPicture(frame, area)).deviation
  )
  return deviations.reduce((sum, value) => sum + value, 0) / frames.length
}

for (const { name, grain, colorFade } of LOOKS) {
  test(`${name} looks the same in the recording`, async ({ page }) => {
    await loadTone(page, SILENCE)
    await setSlider(page, 'Color Fade', colorFade)
    await waitForPictures(page, 1)
    const plain = await capturePicture(page)
    await setSlider(page, 'Grain', grain)
    const { shown, recorded } = await recordAndCapture(page, GRAINY_FRAMES)

    expectSamePicture(shown, recorded)
    // The photo has a texture of its own, so only what is added to it counts
    for (const { name: areaName, area } of AREAS) {
      const [onPage, inVideo] = [shown, recorded].map((frames) =>
        meanAddedDeviation(frames, plain, area)
      )
      logMeasured(`${areaName}: grain ${onPage} on page, ${inVideo} in video`)
      expect(onPage, areaName).toBeGreaterThan(MIN_GRAIN)
      expect(inVideo, areaName).toBeGreaterThan(MIN_GRAIN)
    }
  })
}

test('a trace looks the same in the recording', async ({ page }) => {
  await loadTone(page, STEADY_TONE)
  const { shown, recorded } = await recordAndCapture(page, 1)

  expectSamePicture(shown, recorded)
  const difference = frameDifference(shown[0], recorded[0])
  const lit = litShare(shown[0], onGlass(shown[0], TRACE_AREA))
  logMeasured(`${difference} of the pixels differ, ${lit} of the trace is lit`)
  expect(lit).toBeGreaterThan(0.05)
  expect(difference).toBeLessThan(MAX_TRACE_DIFFERENCE)
})

test('the page shows the chosen video format', async ({ page }) => {
  await loadTone(page, SILENCE)
  await page.getByRole('button', { name: 'Shorts' }).click()
  await waitForPictures(page, 1)

  expect(await pictureSize(page)).toEqual({ width: 1080, height: 1920 })
})

/** Thin strips across edges, whose brightness changes when the edge moves. */
const EDGES: { name: string; area: Region }[] = [
  { name: 'frame', area: { ...LEVEL_EDGE, y: 46, height: 6 } },
  // The crests of the steady tone, between two lines of the grid
  { name: 'trace', area: { x: 300, y: 308, width: 500, height: 6 } },
]

/** How much the mean level of each area changes over a few pictures. */
async function brightnessChanges(
  page: Page,
  areas: { area: Region }[]
): Promise<number[]> {
  const levels: number[][] = areas.map(() => [])
  for (let i = 0; i < 6; i++) {
    await waitForPictures(page, 4)
    const picture = await capturePicture(page)
    areas.forEach(({ area }, index) =>
      levels[index].push(regionStats(picture, inPicture(picture, area)).mean[0])
    )
  }
  return levels.map((values) => Math.max(...values) - Math.min(...values))
}

test('film flicker changes the brightness of the picture by itself', async ({
  page,
}) => {
  await loadTone(page, SILENCE)
  const [, still] = await brightnessChanges(page, AREAS)
  await setSlider(page, 'Flicker', '0.6')
  const [, flickering] = await brightnessChanges(page, AREAS)

  logMeasured(`panel changes by ${still} without and ${flickering} with it`)
  expect(still).toBeLessThan(0.1)
  expect(flickering).toBeGreaterThan(1)
})

test('gate weave moves the frame and the trace', async ({ page }) => {
  await loadTone(page, STEADY_TONE)
  await page.keyboard.press('Space')
  await waitForPictures(page, 24)

  const measure = () => brightnessChanges(page, EDGES)
  const still = await measure()
  await setSlider(page, 'Gate Weave', '2')
  const moving = await measure()
  logMeasured(`edges change by ${still} without weave and ${moving} with it`)
  EDGES.forEach(({ name }, edge) => {
    expect(still[edge], name).toBeLessThan(0.1)
    expect(moving[edge], name).toBeGreaterThan(1)
  })
})

/** The largest share of the picture that an effect brightens in a while. */
async function largestBrightenedShare(
  page: Page,
  before: Frame,
  enough: number
): Promise<number> {
  let largest = 0
  const end = Date.now() + 12_000
  while (largest <= enough && Date.now() < end) {
    await waitForPictures(page, 4)
    const { rgb } = await capturePicture(page)
    let brighter = 0
    for (let i = 0; i < rgb.length; i += 3) {
      if (rgb[i] - before.rgb[i] > 25) brighter++
    }
    largest = Math.max(largest, (brighter * 3) / rgb.length)
  }
  return largest
}

for (const [label, enough] of [
  ['Light Leaks', 0.02],
  ['Dust & Hair', 0.0001],
] as const) {
  test(`${label} can be seen`, async ({ page }) => {
    await loadTone(page, SILENCE)
    await waitForPictures(page, 4)
    const before = await capturePicture(page)

    await setSlider(page, label, '1')
    const share = await largestBrightenedShare(page, before, enough)
    logMeasured(`largest brightened share ${share}`)
    expect(share).toBeGreaterThan(enough)
  })
}
