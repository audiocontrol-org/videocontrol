import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { coloredVideo } from '@/e2e/colors'
import { describe } from '@/review'
import type { FakeVideo } from '@/review.fakes'
import { fileToSend } from '@/smaller'

let video: FakeVideo
beforeAll(async () => {
  video = await coloredVideo()
})
afterAll(() => rmSync(video.folder, { recursive: true }))

/** The sound as it lies in the file, and not only as it is heard. */
const soundOf = (path: string): string =>
  execFileSync('ffmpeg', [
    ...['-v', 'error', '-i', path, '-map', '0:a', '-c', 'copy'],
    ...['-f', 'md5', '-'],
  ]).toString()

const about = (path: string): string =>
  execFileSync('ffprobe', [
    ...['-v', 'error', '-count_packets', '-select_streams', 'v:0'],
    ...['-show_entries', 'stream=width,height,r_frame_rate,nb_read_packets'],
    ...['-of', 'compact', path],
  ]).toString()

it('has every picture and the sound of the original, and is made once', async () => {
  const { shown } = await describe(video.folder)
  if (!shown) throw new Error('No video is shown')
  const { version, video: original } = shown
  const said: string[] = []
  const make = () =>
    fileToSend(
      { smaller: true },
      { version: version.name, video: original },
      (text) => said.push(text)
    )
  const before = readFileSync(original)
  const copy = await make()
  expect(copy).toBe(join(video.folder, `versions/${version.name}.smaller.mp4`))
  expect(about(copy)).toBe(about(original))
  expect(soundOf(copy)).toBe(soundOf(original))
  expect(statSync(copy).size).toBeLessThan(statSync(original).size / 2)
  // A player can begin before all has arrived
  const bytes = readFileSync(copy)
  expect(bytes.indexOf('moov')).toBeLessThan(bytes.indexOf('mdat'))
  expect(readFileSync(original)).toEqual(before)
  const { mtimeMs } = statSync(copy)
  expect(await make()).toBe(copy)
  expect(statSync(copy).mtimeMs).toBe(mtimeMs)
  expect(said).toHaveLength(1)
})
