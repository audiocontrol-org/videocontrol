import { expect, test } from '@playwright/test'
import {
  collectDownloads,
  loadTone,
  logMeasured,
  openApp,
  savedRecording,
  startButton,
} from '@/e2e/helpers/app'
import { audioSeconds, decodeAudio, frameTimes } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'

const SECONDS = 5
/** Two film frames. A larger gap means that a picture is missing. */
const MAX_GAP_MS = 84

test('a recording has 24 evenly timed frames per second', async ({ page }) => {
  const downloads = collectDownloads(page)
  await openApp(page)
  await loadTone(
    page,
    makeWav({ seconds: SECONDS, leftHz: 220, rightHz: 330, amplitude: 0.8 })
  )
  await startButton(page).click()
  const file = await savedRecording(page, downloads, test.info())

  const times = frameTimes(file)
  const gaps = times.slice(1).map((time, i) => (time - times[i]) * 1000)
  const videoSeconds = times[times.length - 1] - times[0]
  const rate = gaps.length / videoSeconds
  const largestGap = Math.max(...gaps)
  const sound = audioSeconds(decodeAudio(file))
  logMeasured(
    `${times.length} frames, ${rate} fps, largest gap ${largestGap} ms, video ${videoSeconds} s, audio ${sound} s`
  )
  expect(rate).toBeGreaterThan(23.5)
  expect(rate).toBeLessThan(24.5)
  expect(largestGap).toBeLessThanOrEqual(MAX_GAP_MS)
  expect(Math.abs(videoSeconds - SECONDS)).toBeLessThan(0.3)
  expect(Math.abs(sound - videoSeconds)).toBeLessThan(0.3)
})
