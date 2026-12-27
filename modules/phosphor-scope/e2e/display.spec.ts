import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { VisualizationMode } from '@videocontrol/video-core'
import {
  capturePicture,
  disableRandomEffects,
  expectPlaying,
  loadTone,
  logMeasured,
  openApp,
  waitForPictures,
} from '@/e2e/helpers/app'
import { frameDifference, litShare } from '@/e2e/helpers/media'
import type { Frame } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'
import { layoutBezel } from '@/lib/bezel/geometry'
import { DISPLAY_MODES } from '@/lib/displayModes'
import { BEZEL_FILL } from '@/lib/picture/drawPicture'

/** Long enough that playback never ends before the captures are done. */
const SECONDS = 20
/** Enough for earlier traces and the analyser's smoothing to fade out. */
const SETTLING_PICTURES = 24
/** Shares of the whole picture, of which the screen is about a sixth. */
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
  const { x, y, size } = layoutBezel(frame.width, frame.height, BEZEL_FILL).crt
  const bottom = litShare(frame, {
    x: x + size * 0.3,
    y: y + size * 0.9,
    width: size * 0.4,
    height: size * 0.05,
  })
  const right = litShare(frame, {
    x: x + size * 0.92,
    y: y + size * 0.4,
    width: size * 0.04,
    height: size * 0.2,
  })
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
