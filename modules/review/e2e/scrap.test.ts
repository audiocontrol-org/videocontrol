import { execFileSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { runIn } from '@/commands.fakes'
import { colorOf, coloredVideo } from '@/e2e/colors'
import { describe } from '@/review'
import type { FakeVideo } from '@/review.fakes'

let video: FakeVideo
beforeAll(async () => {
  video = await coloredVideo()
})
afterAll(() => rmSync(video.folder, { recursive: true }))

const make = (file: string, ...args: string[]) => {
  execFileSync('ffmpeg', [
    ...['-v', 'error', '-y', ...args, join(video.folder, file)],
  ])
  return file
}
const film = (file: string, ...args: string[]) =>
  make(file, '-i', join(video.folder, 'video.mp4'), ...args)
const scrap = (name: string, file: string, ...more: string[]) =>
  runIn(video.folder, [
    ...['scrap', '--group', 'Colors', '--name', name, '--file', file, ...more],
  ])
const found = async (id: string) => {
  const { review, files } = await describe(video.folder)
  const is = review.scrapbook
    .flatMap(({ scraps }) => scraps)
    .find((one) => one.id === id)?.is
  return { is, files }
}

it('measures a film and takes its still, from the middle or as told', async () => {
  const stillOf = async (id: string) => {
    const { is, files } = await found(id)
    if (is?.type !== 'film') throw new Error(`${id} is no film`)
    expect(is.length).toBeCloseTo(3, 1)
    return colorOf(files.get(is.still) ?? '')
  }
  expect(await scrap('Middle', 'video.mp4')).toMatchObject({ status: 0 })
  expect(await stillOf('middle')).toBe('lime')
  await scrap('Late', 'video.mp4', '--still', '2.5')
  expect(await stillOf('late')).toBe('blue')
  const { status, err } = await scrap('Over', 'video.mp4', '--still', '3.5')
  expect(status).toBe(1)
  expect(err).toContain('3.0 seconds')
})

it('takes a film without sound', async () => {
  film('silent.mp4', '-an', '-c:v', 'copy')
  expect(await scrap('Silent', 'silent.mp4')).toMatchObject({ status: 0 })
})

it('refuses a film that a phone cannot play, and says how to change it', async () => {
  const wide = ['-c:v', 'libx264', '-pix_fmt', 'yuv444p', '-t', '1']
  film('wide.mp4', ...wide)
  film('edit.mp4', '-c:v', 'mpeg4', '-t', '1')
  for (const file of ['wide.mp4', 'edit.mp4']) {
    const { status, err } = await scrap('No', file)
    expect(status).toBe(1)
    expect(err).toMatch(/ffmpeg -i .*libx264.*yuv420p/)
  }
  expect((await found('no')).is).toBeUndefined()
  expect(existsSync(join(video.folder, 'review/scrapbook/no.mp4'))).toBe(false)
})

it('measures how loud a sound is from its beginning to its end', async () => {
  // Silence, then a tone that gets half as loud
  make(
    'tone.wav',
    ...['-f', 'lavfi', '-i', 'sine=d=3', '-af'],
    "volume='if(lt(t,1),0,if(lt(t,2),1,0.5))':eval=frame"
  )
  expect(await scrap('Tone', 'tone.wav')).toMatchObject({ status: 0 })
  const { is } = await found('tone')
  if (is?.type !== 'sound') throw new Error('It is no sound')
  expect(is.length).toBeCloseTo(3, 1)
  expect(is.loudness).toHaveLength(140)
  expect(is.loudness[20]).toBe(0)
  expect(is.loudness[70]).toBeGreaterThan(95)
  expect(is.loudness[120]).toBeGreaterThan(45)
  expect(is.loudness[120]).toBeLessThan(55)
})
