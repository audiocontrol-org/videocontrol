import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { VisualizationMode } from '@videocontrol/video-core'
import {
  capturePicture,
  disableRandomEffects,
  expectPlaying,
  inPicture,
  loadTone,
  logMeasured,
  onGlass,
  openApp,
  setSlider,
  waitForPictures,
} from '@/e2e/helpers/app'
import { frameDifference, litShare, regionStats } from '@/e2e/helpers/media'
import type { Frame } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'
import { DISPLAY_MODES } from '@/lib/displayModes'

/** Long enough that playback never ends before the captures are done. */
const SECONDS = 20
/** Enough for earlier traces and the analyser's smoothing to fade out. */
const SETTLING_PICTURES = 24
/** Shares of the whole picture, of which the screen is about an eighth. */
const MIN_DIFFERENCE = 0.0005

const SILENCE = makeWav({
  seconds: SECONDS,
  leftHz: 220,
  rightHz: 330,
  amplitude: 0,
})
const SIGNAL_A = makeWav({
  seconds: SECONDS,
  leftHz: 220,
  rightHz: 330,
  amplitude: 0.8,
})
const SIGNAL_B = makeWav({
  seconds: SECONDS,
  leftHz: 880,
  rightHz: 550,
  amplitude: 0.3,
})

/** The least share of a strip that a trace crossing it lights up. */
const MIN_LIT_SHARE = 0.004

/**
 * Tells the mode from where its trace crosses the screen. The spectrum has its
 * zero line along the bottom, the waveform runs to the right edge, and the
 * Lissajous figure reaches neither.
 */
function modeShown(frame: Frame): VisualizationMode {
  const [bottom, right] = [
    { x: 0.3, y: 0.94, width: 0.4, height: 0.05 },
    { x: 0.92, y: 0.4, width: 0.04, height: 0.2 },
  ].map((area) => litShare(frame, onGlass(frame, area)))
  logMeasured(`bottom ${bottom}, right ${right}`)
  if (bottom > MIN_LIT_SHARE) return 'spectrum'
  if (right > MIN_LIT_SHARE) return 'waveform'
  return 'lissajous'
}

/** Captures the trace twice while a file plays. */
async function captureWhilePlaying(
  page: Page,
  wav: Buffer
): Promise<[Frame, Frame]> {
  await loadTone(page, wav)
  await page.keyboard.press('Space')
  await expectPlaying(page)
  await waitForPictures(page, SETTLING_PICTURES)
  const first = await capturePicture(page)
  await waitForPictures(page, 2)
  const second = await capturePicture(page)
  await expectPlaying(page)
  return [first, second]
}

for (const { key, mode: name } of DISPLAY_MODES) {
  test(`the ${name} display follows the signal`, async ({ page }) => {
    await openApp(page)
    await disableRandomEffects(page)
    await page.keyboard.press(key)

    const [silence, silenceAgain] = await captureWhilePlaying(page, SILENCE)
    const [signalA] = await captureWhilePlaying(page, SIGNAL_A)
    const [signalB] = await captureWhilePlaying(page, SIGNAL_B)

    const baseline = frameDifference(silence, silenceAgain)
    const fromSilence = frameDifference(signalA, silence)
    const betweenSignals = frameDifference(signalA, signalB)
    logMeasured(
      `silence ${baseline}, A/silence ${fromSilence}, A/B ${betweenSignals}`
    )

    expect(fromSilence).toBeGreaterThan(MIN_DIFFERENCE)
    expect(fromSilence).toBeGreaterThan(3 * baseline)
    expect(betweenSignals).toBeGreaterThan(MIN_DIFFERENCE)
    expect(betweenSignals).toBeGreaterThan(3 * baseline)
    expect(modeShown(signalA)).toBe(name)
    expect(modeShown(signalB)).toBe(name)
  })
}

test('silence lies on the center line of the grid', async ({ page }) => {
  await openApp(page)
  await disableRandomEffects(page)
  await page.keyboard.press('1')
  const [, picture] = await captureWhilePlaying(page, SILENCE)

  // A column between two lines of the grid
  const { x, y } = inPicture(picture, { x: 458, y: 513, width: 0, height: 0 })
  const green = (row: number) =>
    picture.rgb[(row * picture.width + Math.round(x)) * 3 + 1]
  const rows = Array.from({ length: 200 }, (_, i) => Math.round(y) - 100 + i)
  const brightest = rows.reduce((a, b) => (green(b) > green(a) ? b : a))
  logMeasured(
    `the line is at ${brightest}, level ${green(brightest)}, not ${y}`
  )
  expect(green(brightest)).toBeGreaterThan(100)
  expect(Math.abs(brightest - y)).toBeLessThanOrEqual(1.5)
})

test('the glow reaches beyond the trace, and a steady trace stays green', async ({
  page,
}) => {
  await openApp(page)
  await disableRandomEffects(page)
  await page.keyboard.press('1')
  await loadTone(page, SILENCE)
  await page.keyboard.press('Space')

  const beside: number[] = []
  for (const glow of ['0', '3']) {
    await setSlider(page, 'Glow Intensity', glow)
    await waitForPictures(page, SETTLING_PICTURES)
    const picture = await capturePicture(page)
    const area = { x: 430, y: 497, width: 55, height: 6 }
    beside.push(regionStats(picture, inPicture(picture, area)).mean[1])

    const line = inPicture(picture, { ...area, y: 511.5, height: 3 })
    const [red, green] = regionStats(picture, line).mean
    logMeasured(
      `glow ${glow}: beside the line ${beside}, red ${red}, green ${green}`
    )
    expect(green).toBeGreaterThan(100)
    expect(red).toBeLessThan(green * 0.8)
  }
  expect(beside[1]).toBeGreaterThan(beside[0] + 5)
})
