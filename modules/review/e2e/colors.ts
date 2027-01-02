/** A real video of three colors, from 1:00 to 1:03 of its song. */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  mapEntry,
  toDirection,
  toDiscovery,
} from '../../project/src/entries.fakes'
import { fakeVideo, scene, shot, type FakeVideo } from '@/review.fakes'

export const COLORS = ['red', 'lime', 'blue'] as const
export const START = 60

const ffmpeg = (...args: string[]): Buffer =>
  execFileSync('ffmpeg', ['-v', 'error', ...args])

function colorVideo(): Buffer {
  const folder = mkdtempSync(join(tmpdir(), 'colors-'))
  const file = join(folder, 'colors.mp4')
  const inputs = COLORS.flatMap((color) => [
    ...['-f', 'lavfi', '-i', `color=${color}:s=320x180:r=24:d=1`],
  ])
  ffmpeg(
    ...[...inputs, '-f', 'lavfi', '-i', `sine=d=${COLORS.length}`],
    ...['-filter_complex', 'concat=n=3,noise=alls=30:allf=t'],
    // Large enough to be kept in several pieces
    ...['-crf', '4', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'],
    file
  )
  const content = readFileSync(file)
  rmSync(folder, { recursive: true })
  return content
}

/** The strongest of red, green and blue in a picture. */
export function colorOf(picture: string): (typeof COLORS)[number] {
  const pixel = [
    ...ffmpeg(
      ...['-i', picture, '-vf', 'scale=1:1', '-f', 'rawvideo'],
      ...['-pix_fmt', 'rgb24', '-']
    ),
  ]
  return COLORS[pixel.indexOf(Math.max(...pixel))]
}

/** A scene that the video does not show, and one with a shot of each color. */
export async function coloredVideo(): Promise<FakeVideo> {
  const video = fakeVideo()
  video.write('review/review.json', { title: 'Three Colors' })
  video.write('review/acts.json', [
    {
      name: null,
      scenes: [scene('Intro', 0, START), scene('Verse 1', START, START + 3)],
    },
  ])
  video.write(
    'review/shots.json',
    COLORS.map((color, index) => ({
      ...shot(color, START + index, START + index + 1),
      // The very first picture of each color
      still: START + index,
    }))
  )
  video.write('brief.md', '# A brief\n\nThree colors.')
  video.write('words.md', 'Red, green, blue.')
  video.write(
    'story.md',
    '# The story\n\n| Song | Time | What happens |\n| --- | --- | --- |\n| The very first verse | 0:00 to 0:35 | A color comes, and stays for a second |'
  )
  video.write('review/foundations.json', {
    story: 'story.md',
    documents: [
      { name: 'The brief', file: 'brief.md' },
      { name: 'The words', file: 'words.md' },
    ],
    ...{ assets: [], designs: [] },
  })
  video.record(
    toDiscovery,
    toDirection,
    mapEntry({
      adds: ['Intro', 'Verse 1'].map((name) => ({ area: 'story', name })),
    })
  )
  await video.keep(START, START + COLORS.length, colorVideo())
  return video
}
