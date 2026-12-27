import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  capturePicture,
  collectDownloads,
  disableRandomEffects,
  loadTone,
  logMeasured,
  openApp,
  savedRecording,
  setSlider,
  startButton,
  waitForFrames,
} from '@/e2e/helpers/app'
import { decodeFrame, regionStats } from '@/e2e/helpers/media'
import type { Frame, Region } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'
import { BEZEL, layoutBezel } from '@/lib/bezel/geometry'
import { BEZEL_FILL } from '@/lib/picture/drawPicture'

type Size = Pick<Frame, 'width' | 'height'>

/** Silence leaves only the film effects moving. */
const SILENCE = makeWav({ seconds: 3, leftHz: 220, rightHz: 220, amplitude: 0 })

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
      ['Grain', '1'],
      ['Color Fade', '0.5'],
    ],
  },
]

/** Brightness levels out of 255 by which the two pictures may differ. */
const MAX_LEVEL_DIFFERENCE = 5
/** Grain that is plainly there. Without it, dark areas measure below 1. */
const MIN_GRAIN = 2

/** Finds an area given in the bezel's units in a picture. */
function inPicture({ width, height }: Size, area: Region): Region {
  const bezel = layoutBezel(width, height, BEZEL_FILL)
  const scale = bezel.width / BEZEL.width
  return {
    x: bezel.x + area.x * scale,
    y: bezel.y + area.y * scale,
    width: area.width * scale,
    height: area.height * scale,
  }
}

test.beforeEach(async ({ page }) => {
  await openApp(page)
  await disableRandomEffects(page)
  await page.keyboard.press('1')
})

for (const { name, settings } of LOOKS) {
  test(`${name} looks the same in the recording`, async ({ page }) => {
    const downloads = collectDownloads(page)
    await loadTone(page, SILENCE)
    for (const [label, value] of settings) await setSlider(page, label, value)
    await waitForFrames(page, 30)
    const shown = await capturePicture(page)

    await startButton(page).click()
    const file = await savedRecording(page, downloads, test.info())
    const recorded = decodeFrame(file, 1.5)
    expect([shown.width, shown.height]).toEqual([
      recorded.width,
      recorded.height,
    ])

    for (const { name: areaName, area } of AREAS) {
      const onPage = regionStats(shown, inPicture(shown, area))
      const inVideo = regionStats(recorded, inPicture(recorded, area))
      logMeasured(
        `${areaName}: page ${JSON.stringify(onPage)}, video ${JSON.stringify(inVideo)}`
      )
      onPage.mean.forEach((level, channel) => {
        expect(
          Math.abs(level - inVideo.mean[channel]),
          `${areaName}, channel ${channel}`
        ).toBeLessThan(MAX_LEVEL_DIFFERENCE)
      })
      expect(onPage.deviation, areaName).toBeGreaterThan(MIN_GRAIN)
      expect(inVideo.deviation, areaName).toBeGreaterThan(MIN_GRAIN)
    }
  })
}

test('the page shows the chosen video format', async ({ page }) => {
  await loadTone(page, SILENCE)
  await page.getByRole('button', { name: 'Shorts' }).click()
  await waitForFrames(page, 3)

  const { width, height } = await capturePicture(page)
  expect([width, height]).toEqual([1080, 1920])
})

/** Thin strips across edges, whose brightness changes when the edge moves. */
const EDGES: { name: string; area: Region }[] = [
  { name: 'frame', area: { x: 300, y: -3, width: 200, height: 6 } },
  { name: 'screen', area: { x: 390, y: 77, width: 20, height: 6 } },
]

test('gate weave moves the frame and the screen', async ({ page }) => {
  await loadTone(page, SILENCE)

  /** How much the brightness of each edge changes over a few pictures. */
  const measure = async () => {
    const levels: number[][] = EDGES.map(() => [])
    for (let i = 0; i < 6; i++) {
      await waitForFrames(page, 10)
      const picture = await capturePicture(page)
      EDGES.forEach(({ area }, edge) =>
        levels[edge].push(
          regionStats(picture, inPicture(picture, area)).mean[0]
        )
      )
    }
    return levels.map((values) => Math.max(...values) - Math.min(...values))
  }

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
    await waitForFrames(page, 10)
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
    await waitForFrames(page, 10)
    const before = await capturePicture(page)

    await setSlider(page, label, '1')
    const share = await largestBrightenedShare(page, before, enough)
    logMeasured(`largest brightened share ${share}`)
    expect(share).toBeGreaterThan(enough)
  })
}
