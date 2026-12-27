import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  capturePicture,
  collectDownloads,
  disableRandomEffects,
  inPicture,
  loadTone,
  logMeasured,
  openApp,
  pictureSize,
  savedRecording,
  setSlider,
  startButton,
  stopButton,
  waitForPictures,
} from '@/e2e/helpers/app'
import {
  decodeFrame,
  frameDifference,
  largestBlockDifference,
  largestLineDifference,
  litShare,
  regionStats,
} from '@/e2e/helpers/media'
import type { Frame, Region } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'
import { layoutBezel } from '@/lib/bezel/geometry'
import { BEZEL_FILL } from '@/lib/picture/drawPicture'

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
/** The middle of the screen, in the bezel's own units. */
const TRACE_AREA: Region = { x: 250, y: 300, width: 300, height: 120 }

/** Areas without a trace or an edge, in the bezel's own units. */
const AREAS: { name: string; area: Region }[] = [
  { name: 'dark screen', area: { x: 340, y: 130, width: 120, height: 100 } },
  { name: 'panel', area: { x: 200, y: 660, width: 400, height: 60 } },
]

const LOOKS: { name: string; settings: [label: string, value: string][] }[] = [
  { name: 'grain', settings: [['Grain', '0.4']] },
  {
    name: 'grain and color fade',
    settings: [
      // More would differ between any two frames by almost the limit
      ['Grain', '0.5'],
      ['Color Fade', '0.5'],
    ],
  },
]

/** Brightness levels out of 255 by which the two pictures may differ. */
const MAX_LEVEL_DIFFERENCE = 5
/** Divides both sides of the picture, and is large enough to even out grain. */
const BLOCK_SIZE = 120
/** Grain that is plainly there. Without it, dark areas measure below 1. */
const MIN_GRAIN = 2

/** How far around the edges of the bezel to compare single lines of pixels. */
const EDGE_REACH = 8
/** Grain and compression give up to 4. A shift by 1 pixel or a blur gives 12. */
const MAX_EDGE_DIFFERENCE = 7
/**
 * The share of pixels that may differ plainly when a trace is on the screen.
 * Compression alone gives 0.005, and a shift by one pixel gives 0.025.
 */
const MAX_TRACE_DIFFERENCE = 0.01

/** Compares the pixels across the left and the top edge of the bezel. */
function edgeDifference(a: Frame, b: Frame): number {
  const { x, y, width, height } = layoutBezel(a.width, a.height, BEZEL_FILL)
  const across = 2 * EDGE_REACH
  const left = {
    x: Math.round(x) - EDGE_REACH,
    y: y + height * 0.2,
    width: across,
    height: height * 0.6,
  }
  const top = {
    x: x + width * 0.2,
    y: Math.round(y) - EDGE_REACH,
    width: width * 0.6,
    height: across,
  }
  return Math.max(
    largestLineDifference(a, b, left, 'columns'),
    largestLineDifference(a, b, top, 'rows')
  )
}

test.beforeEach(async ({ page }) => {
  await openApp(page)
  await disableRandomEffects(page)
  await page.keyboard.press('1')
})

/** Records, and returns what the page showed meanwhile and a recorded frame. */
async function recordAndCapture(
  page: Page
): Promise<{ shown: Frame; recorded: Frame }> {
  const downloads = collectDownloads(page)
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await waitForPictures(page, 24)
  const shown = await capturePicture(page)
  // Otherwise the trace may have faded from the page already
  await expect(stopButton(page)).toBeVisible()
  await stopButton(page).click()
  const file = await savedRecording(page, downloads, test.info())
  return { shown, recorded: decodeFrame(file, 0.5) }
}

function expectSamePicture(shown: Frame, recorded: Frame): void {
  expect([shown.width, shown.height]).toEqual([recorded.width, recorded.height])
  const blocks = largestBlockDifference(shown, recorded, BLOCK_SIZE)
  const edges = edgeDifference(shown, recorded)
  logMeasured(`largest difference in blocks ${blocks}, at the edges ${edges}`)
  expect(blocks).toBeLessThan(MAX_LEVEL_DIFFERENCE)
  expect(edges).toBeLessThan(MAX_EDGE_DIFFERENCE)
}

for (const { name, settings } of LOOKS) {
  test(`${name} looks the same in the recording`, async ({ page }) => {
    await loadTone(page, SILENCE)
    for (const [label, value] of settings) await setSlider(page, label, value)
    const { shown, recorded } = await recordAndCapture(page)

    expectSamePicture(shown, recorded)
    for (const { name: areaName, area } of AREAS) {
      const [onPage, inVideo] = [shown, recorded].map(
        (frame) => regionStats(frame, inPicture(frame, area)).deviation
      )
      logMeasured(`${areaName}: grain ${onPage} on page, ${inVideo} in video`)
      expect(onPage, areaName).toBeGreaterThan(MIN_GRAIN)
      expect(inVideo, areaName).toBeGreaterThan(MIN_GRAIN)
    }
  })
}

test('a trace looks the same in the recording', async ({ page }) => {
  await loadTone(page, STEADY_TONE)
  const { shown, recorded } = await recordAndCapture(page)

  expectSamePicture(shown, recorded)
  const difference = frameDifference(shown, recorded)
  const lit = litShare(shown, inPicture(shown, TRACE_AREA))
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
  { name: 'frame', area: { x: 300, y: -3, width: 200, height: 6 } },
  { name: 'screen', area: { x: 390, y: 77, width: 20, height: 6 } },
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

test('gate weave moves the frame and the screen', async ({ page }) => {
  await loadTone(page, SILENCE)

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
