import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  captureTrace,
  disableRandomEffects,
  expectPlaying,
  loadTone,
  logMeasured,
  openApp,
  waitForFrames,
} from '@/e2e/helpers/app'
import { frameDifference, litShare } from '@/e2e/helpers/media'
import type { Frame } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'

/** Long enough that playback never ends before the captures are done. */
const SECONDS = 20
/** Enough for earlier traces and the analyser's smoothing to fade out. */
const SETTLING_FRAMES = 60
const MIN_DIFFERENCE = 0.002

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

/** The least share of an edge strip that a trace reaching it lights up. */
const MIN_EDGE_SHARE = 0.01

/**
 * Tells the mode from where its trace touches the edges of the canvas. The
 * spectrum has its zero line along the bottom, the waveform starts at the left
 * edge, and the Lissajous figure touches neither.
 */
function modeShown(frame: Frame): string {
  const { width, height } = frame
  const strip = Math.round(width * 0.01)
  const bottom = litShare(frame, {
    x: 0,
    y: height - strip,
    width,
    height: strip,
  })
  const left = litShare(frame, { x: 0, y: 0, width: strip, height })
  logMeasured(`bottom edge ${bottom}, left edge ${left}`)
  if (bottom > MIN_EDGE_SHARE) return 'spectrum'
  if (left > MIN_EDGE_SHARE) return 'waveform'
  return 'lissajous'
}

const MODES = [
  { key: '1', name: 'waveform' },
  { key: '2', name: 'lissajous' },
  { key: '3', name: 'spectrum' },
]

/** Captures the trace twice while a file plays. */
async function captureWhilePlaying(
  page: Page,
  wav: Buffer
): Promise<[Frame, Frame]> {
  await loadTone(page, wav)
  await page.keyboard.press('Space')
  await expectPlaying(page)
  await waitForFrames(page, SETTLING_FRAMES)
  const first = await captureTrace(page)
  await waitForFrames(page, 5)
  const second = await captureTrace(page)
  await expectPlaying(page)
  return [first, second]
}

for (const { key, name } of MODES) {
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
