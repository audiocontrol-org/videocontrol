import { expect, test } from '@playwright/test'
import { FILM_FRAME_RATE } from '@videocontrol/video-core'
import {
  collectDownloads,
  countRecordedPictures,
  loadTone,
  logMeasured,
  openApp,
  savedRecording,
  startButton,
  stopButton,
} from '@/e2e/helpers/app'
import {
  audioSeconds,
  countFrames,
  decodeAudio,
  frameTimes,
  lengthOfPictures,
} from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'

const SECONDS = 5
const RECORDINGS = 10

test('a recording has 24 frames per second and every picture', async ({
  page,
}) => {
  const downloads = collectDownloads(page)
  await openApp(page)
  await loadTone(
    page,
    makeWav({ seconds: SECONDS, leftHz: 220, rightHz: 330, amplitude: 0.8 })
  )
  await startButton(page).click()
  const file = await savedRecording(page, downloads, test.info())

  const pictures = await countRecordedPictures(page)
  const times = frameTimes(file)
  const gaps = times.slice(1).map((time, i) => (time - times[i]) * 1000)
  const videoSeconds = lengthOfPictures(times, FILM_FRAME_RATE)
  const rate = gaps.length / (times[times.length - 1] - times[0])
  const largestGap = Math.max(...gaps)
  const sound = audioSeconds(decodeAudio(file))
  logMeasured(
    `${times.length} frames of ${pictures} pictures, ${rate} fps, largest gap ${largestGap} ms, video ${videoSeconds} s, audio ${sound} s`
  )
  expect(times).toHaveLength(pictures)
  expect(rate).toBeGreaterThan(23.5)
  expect(rate).toBeLessThan(24.5)
  expect(Math.abs(videoSeconds - SECONDS)).toBeLessThan(0.3)
  expect(Math.abs(sound - videoSeconds)).toBeLessThan(0.3)
})

test('a recording that is stopped by hand has every picture', async ({
  page,
}) => {
  const downloads = collectDownloads(page)
  await openApp(page)
  await loadTone(
    page,
    makeWav({ seconds: 30, leftHz: 220, rightHz: 330, amplitude: 0.8 })
  )
  const missing: number[] = []
  for (let i = 1; i <= RECORDINGS; i++) {
    await startButton(page).click()
    await expect(stopButton(page)).toBeVisible()
    // Stops at a different moment within a picture each time
    await page.waitForTimeout(300 + i * 7)
    await stopButton(page).click()
    const file = await savedRecording(page, downloads, test.info(), i)
    missing.push((await countRecordedPictures(page)) - countFrames(file))
  }
  logMeasured(`missing pictures: ${missing}`)
  expect(missing).toEqual(missing.map(() => 0))
})
