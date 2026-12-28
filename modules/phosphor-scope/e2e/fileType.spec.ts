import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { FILM_FRAME_RATE, VIDEO_FORMATS } from '@videocontrol/video-core'
import {
  collectDownloads,
  loadTone,
  logMeasured,
  openApp,
  savedRecording,
  startButton,
  waitForOutcome,
} from '@/e2e/helpers/app'
import {
  audioSeconds,
  decodeAudio,
  frameTimes,
  lengthOfPictures,
  readSize,
  showEntries,
} from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'

const SECONDS = 4
const TONE = makeWav({
  seconds: SECONDS,
  leftHz: 220,
  rightHz: 330,
  amplitude: 0.8,
})

/** The names of the boxes that an MP4 file consists of. */
function topLevelBoxes(file: string): string[] {
  const data = readFileSync(file)
  const names: string[] = []
  for (let at = 0; at < data.length; ) {
    const size = data.readUInt32BE(at)
    if (size < 8) throw new Error(`Cannot read the box at ${at} of ${file}`)
    names.push(data.toString('latin1', at + 4, at + 8))
    at += size
  }
  return names
}

for (const [format, { name, width, height }] of Object.entries(VIDEO_FORMATS)) {
  // https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media
  test(`a ${format} recording is an MP4 file within Instagram's rules`, async ({
    page,
  }) => {
    const downloads = collectDownloads(page)
    await openApp(page)
    await loadTone(page, TONE)
    await page.getByRole('button', { name, exact: true }).click()
    await startButton(page).click()
    const file = await savedRecording(page, downloads, test.info())

    expect(file).toMatch(/\.mp4$/)
    expect(readSize(file)).toEqual({ width, height })
    const video = showEntries(
      file,
      'v:0',
      'stream=codec_name,profile,pix_fmt,level,field_order,bit_rate'
    )
    const sound = showEntries(
      file,
      'a:0',
      'stream=codec_name,sample_rate,channels'
    )
    const boxes = topLevelBoxes(file)
    logMeasured(`${video} | ${sound} | ${[...new Set(boxes)]}`)
    // 4:2:0 in either range of levels
    expect(video).toMatch(/^h264,High,yuvj?420p,/)
    expect(sound).toBe('aac,48000,2')
    expect(boxes.indexOf('moov')).toBeGreaterThan(0)
    expect(boxes.indexOf('moov')).toBeLessThan(boxes.indexOf('mdat'))
    expect(readFileSync(file).includes('edts')).toBe(false)

    const times = frameTimes(file)
    expect(times[0]).toBe(0)
    const seconds = lengthOfPictures(times, FILM_FRAME_RATE)
    expect(Math.abs(seconds - SECONDS)).toBeLessThan(0.3)
    expect(Math.abs(audioSeconds(decodeAudio(file)) - SECONDS)).toBeLessThan(
      0.3
    )
  })
}

test('without MP4, the recording is WebM and the page says so', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const isTypeSupported = MediaRecorder.isTypeSupported.bind(MediaRecorder)
    MediaRecorder.isTypeSupported = (type) =>
      !type.startsWith('video/mp4') && isTypeSupported(type)
  })
  const downloads = collectDownloads(page)
  await openApp(page)
  await loadTone(page, TONE)
  await startButton(page).click()
  const message = page.getByRole('status')
  await expect(message).toContainText('Instagram does not accept WebM')
  expect(downloads).toHaveLength(0)

  await waitForOutcome(page, downloads)
  await expect(startButton(page)).toBeEnabled()
  await expect(message).toContainText('Instagram does not accept WebM')
  const file = test.info().outputPath(downloads[0].suggestedFilename())
  await downloads[0].saveAs(file)
  expect(file).toMatch(/\.webm$/)
  expect(showEntries(file, 'v:0', 'stream=codec_name')).toBe('vp9')
})
