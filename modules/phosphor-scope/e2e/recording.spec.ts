import { expect, test } from '@playwright/test'
import type { Download } from '@playwright/test'
import {
  chooseFile,
  collectDownloads,
  disableRandomEffects,
  expectPlaying,
  expectStopped,
  inPicture,
  loadTone,
  logMeasured,
  openApp,
  playButton,
  savedRecording,
  startButton,
  stopButton,
  stopOnceRecording,
  waitForOutcome,
} from '@/e2e/helpers/app'
import {
  audioSeconds,
  countFrames,
  decodeAudio,
  decodeFrame,
  frameDifference,
  litShare,
  regionStats,
  rmsLevel,
  toneShare,
} from '@/e2e/helpers/media'
import type { Region } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'
import { layoutBezel } from '@/lib/bezel/geometry'
import { BEZEL_FILL } from '@/lib/picture/drawPicture'

/**
 * Well above the noise between two frames of an unchanged display. Without it, a
 * tiny difference would pass the comparison whenever that noise is close to 0.
 */
const MIN_MODE_CHANGE = 0.02
const MIN_SPECTRUM_SHARE = 0.02
const MIN_LEVEL = 0.3

let downloads: Download[]

function tone(hz: number, seconds: number): Buffer {
  return makeWav({ seconds, leftHz: hz, rightHz: hz, amplitude: 0.8 })
}

/**
 * The part of a recorded frame that only the spectrum of a 6000 Hz tone lights
 * up: the foot of its peak, below the lowest point that the waveform reaches.
 */
function peakFoot(frame: { width: number; height: number }): Region {
  const { x, y, size } = layoutBezel(frame.width, frame.height, BEZEL_FILL).crt
  return {
    x: x + size * 0.75,
    y: y + size * 0.85,
    width: size * 0.1,
    height: size * 0.03,
  }
}

test.beforeEach(async ({ page }) => {
  downloads = collectDownloads(page)
  await openApp(page)
  await disableRandomEffects(page)
})

test('records the supplied tone', async ({ page }) => {
  await loadTone(page, tone(440, 2))
  await startButton(page).click()

  const file = await savedRecording(page, downloads, test.info())
  const audio = decodeAudio(file)
  const share = toneShare(audio, 440)
  const level = rmsLevel(audio)
  logMeasured(`${audioSeconds(audio)} s, 440 Hz share ${share}, level ${level}`)
  expect(audioSeconds(audio)).toBeGreaterThanOrEqual(1.5)
  expect(audioSeconds(audio)).toBeLessThanOrEqual(2.6)
  expect(share).toBeGreaterThan(0.5)
  expect(level).toBeGreaterThan(MIN_LEVEL)
})

test('R starts, button stops', async ({ page }) => {
  await loadTone(page, tone(440, 30))
  await page.keyboard.press('r')
  await expect(stopButton(page)).toBeVisible()
  await page.waitForTimeout(1000)
  await stopButton(page).click()

  const file = await savedRecording(page, downloads, test.info())
  expect(countFrames(file)).toBeGreaterThan(0)
})

test('button starts, R stops', async ({ page }) => {
  await loadTone(page, tone(440, 30))
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await page.waitForTimeout(1000)
  await page.keyboard.press('r')

  const file = await savedRecording(page, downloads, test.info())
  expect(countFrames(file)).toBeGreaterThan(0)
})

test('mode change appears in the video', async ({ page }) => {
  // Eight samples per wave, which divides the audio engine's blocks of 128. The
  // waveform then looks the same in every frame.
  await loadTone(page, tone(6000, 30))
  await page.keyboard.press('1')
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await page.waitForTimeout(2000)
  await page.keyboard.press('3')
  await page.waitForTimeout(2000)
  await stopButton(page).click()

  // The change is about 2 s into the video, and the video lasts about 4 s
  const file = await savedRecording(page, downloads, test.info())
  const before = decodeFrame(file, 0.8)
  const justBefore = decodeFrame(file, 1.3)
  const after = decodeFrame(file, 3.2)
  const steady = frameDifference(before, justBefore)
  const change = frameDifference(justBefore, after)
  const footBefore = litShare(justBefore, peakFoot(justBefore))
  const footAfter = litShare(after, peakFoot(after))
  logMeasured(
    `before ${steady}, across the change ${change}, foot of the peak ${footBefore} then ${footAfter}`
  )
  expect(change).toBeGreaterThan(MIN_MODE_CHANGE)
  expect(change).toBeGreaterThan(3 * steady)
  expect(footBefore).toBe(0)
  expect(footAfter).toBeGreaterThan(MIN_SPECTRUM_SHARE)
})

test('second recording contains nothing from the first', async ({ page }) => {
  await loadTone(page, tone(440, 30))
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await page.waitForTimeout(1000)
  await stopButton(page).click()
  const first = await savedRecording(page, downloads, test.info())
  expect(toneShare(decodeAudio(first), 440)).toBeGreaterThan(0.5)

  await loadTone(page, tone(880, 2))
  await startButton(page).click()
  const second = await savedRecording(page, downloads, test.info(), 2)
  const audio = decodeAudio(second)
  const own = toneShare(audio, 880)
  const earlier = toneShare(audio, 440)
  const level = rmsLevel(audio)
  logMeasured(
    `${audioSeconds(audio)} s, 880 Hz share ${own}, 440 Hz share ${earlier}, level ${level}`
  )
  expect(audioSeconds(audio)).toBeGreaterThanOrEqual(1.5)
  expect(audioSeconds(audio)).toBeLessThanOrEqual(2.6)
  expect(own).toBeGreaterThan(0.5)
  expect(earlier).toBeLessThan(0.05)
  expect(level).toBeGreaterThan(MIN_LEVEL)
})

test('a recording starts without the sound of an earlier one', async ({
  page,
}) => {
  await page.keyboard.press('3')
  await loadTone(page, tone(6000, 30))
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await page.waitForTimeout(1000)
  await stopButton(page).click()
  const first = await savedRecording(page, downloads, test.info())
  const peak = decodeFrame(first, 0.7)
  expect(litShare(peak, peakFoot(peak))).toBeGreaterThan(MIN_SPECTRUM_SHARE)

  await loadTone(
    page,
    makeWav({ seconds: 2, leftHz: 440, rightHz: 440, amplitude: 0 })
  )
  await page.waitForTimeout(1500)
  await startButton(page).click()
  const second = await savedRecording(page, downloads, test.info(), 2)
  const shares = [0, 0.1, 0.2, 0.4].map((seconds) => {
    const frame = decodeFrame(second, seconds)
    return litShare(frame, peakFoot(frame))
  })
  logMeasured(`share of the old peak in the second video ${shares}`)
  expect(shares).toEqual([0, 0, 0, 0])
})

test('the first video frame shows the scope', async ({ page }) => {
  await loadTone(page, tone(440, 30))
  for (let recording = 1; recording <= 4; recording++) {
    await startButton(page).click()
    await expect(stopButton(page)).toBeVisible()
    await page.waitForTimeout(400)
    await stopButton(page).click()
    const file = await savedRecording(page, downloads, test.info(), recording)
    const levels = [0, 0.3].map((seconds) => {
      const frame = decodeFrame(file, seconds)
      const panel = inPicture(frame, { x: 200, y: 660, width: 400, height: 60 })
      return regionStats(frame, panel).mean[1]
    })
    logMeasured(`panel level ${levels[0]} at first, then ${levels[1]}`)
    expect(levels[1]).toBeGreaterThan(5)
    expect(Math.abs(levels[0] - levels[1])).toBeLessThan(3)
  }
})

test('starting during playback records from the beginning', async ({
  page,
}) => {
  await loadTone(page, tone(440, 3))
  await playButton(page).click()
  await expectPlaying(page)
  await page.waitForTimeout(1000)
  await expectPlaying(page)
  await startButton(page).click()

  const file = await savedRecording(page, downloads, test.info())
  const seconds = audioSeconds(decodeAudio(file))
  logMeasured(`${seconds} s`)
  expect(seconds).toBeGreaterThanOrEqual(2.5)
})

test('Space ends the recording and saves it', async ({ page }) => {
  await loadTone(page, tone(440, 30))
  // The record button keeps the focus, and Space must not press it again
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await page.waitForTimeout(1000)
  await page.keyboard.press('Space')

  const file = await savedRecording(page, downloads, test.info())
  expect(countFrames(file)).toBeGreaterThan(0)
})

test('an immediate stop gives a playable file or an error', async ({
  page,
}) => {
  const alert = page.getByRole('alert')
  await loadTone(page, tone(440, 30))
  await stopOnceRecording(page)
  await startButton(page).click()

  await waitForOutcome(page, downloads)
  if (downloads.length > 0) {
    const file = await savedRecording(page, downloads, test.info())
    const frames = countFrames(file)
    logMeasured(`file with ${frames} frames`)
    expect(frames).toBeGreaterThan(0)
  } else {
    logMeasured('error')
    await expect(alert).toContainText('too short')
    await expect(startButton(page)).toBeEnabled()
    await expectStopped(page)
    expect(downloads).toHaveLength(0)
  }
})

test('a stop after half a second gives a playable file', async ({ page }) => {
  await loadTone(page, tone(440, 30))
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await page.waitForTimeout(500)
  await stopButton(page).click()

  const file = await savedRecording(page, downloads, test.info())
  const frames = countFrames(file)
  logMeasured(`${frames} frames`)
  expect(frames).toBeGreaterThan(0)
})

test('an unreadable file shows an error', async ({ page }) => {
  const alert = page.getByRole('alert')
  await chooseFile(page, 'broken.wav', Buffer.from('This is not audio'))
  await expect(alert).toContainText('Could not read broken.wav as audio')

  await loadTone(page, tone(440, 30))
  await expect(alert).toHaveCount(0)
  await playButton(page).click()
  await expectPlaying(page)
})

test('a failed start leaves nothing running', async ({ page }) => {
  const original = await page.evaluateHandle(() => {
    const recorder = window.MediaRecorder
    window.MediaRecorder = new Proxy(recorder, {
      construct() {
        throw new Error('no recorder for this test')
      },
    })
    return recorder
  })
  await loadTone(page, tone(440, 30))
  await startButton(page).click()

  await expect(page.getByRole('alert')).toContainText(
    'Could not start recording: no recorder for this test'
  )
  await expect(startButton(page)).toBeEnabled()
  await expectStopped(page)
  expect(downloads).toHaveLength(0)

  // Nothing left over may prevent the next recording
  await original.evaluate((recorder) => {
    window.MediaRecorder = recorder
  })
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await page.waitForTimeout(500)
  await stopButton(page).click()
  const file = await savedRecording(page, downloads, test.info())
  expect(countFrames(file)).toBeGreaterThan(0)
})
