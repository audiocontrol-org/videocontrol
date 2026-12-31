import { execFileSync } from 'node:child_process'
import { copyFileSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { coloredVideo } from '@/e2e/colors'
import { describe } from '@/review'
import type { FakeVideo } from '@/review.fakes'
import { fileToSend, filmsToSend } from '@/smaller'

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

it('makes one of a film in the scrapbook, and another of another film', async () => {
  const path = join(video.folder, 'boat.mp4')
  copyFileSync(join(video.folder, 'video.mp4'), path)
  const others = [
    ['scrap-boat.still.jpg', '/a/still.jpg'],
    ['video.mp4', '/a/video.mp4'],
  ] as const
  const make = (smaller?: boolean) =>
    filmsToSend(
      { smaller },
      new Map([['scrap-boat.mp4', path], ...others]),
      () => undefined
    )
  expect((await make()).get('scrap-boat.mp4')).toBe(path)
  const first = await make(true)
  const copy = first.get('scrap-boat.mp4') ?? ''
  expect(copy).not.toBe(path)
  expect(about(copy)).toBe(about(path))
  for (const [id, own] of others) expect(first.get(id)).toBe(own)
  execFileSync('ffmpeg', [
    ...['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=red:d=1', path],
  ])
  const second = (await make(true)).get('scrap-boat.mp4') ?? ''
  expect(second).not.toBe(copy)
  expect(about(second)).toBe(about(path))
})
