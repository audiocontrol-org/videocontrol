/** A small video of a paper boat for tests. */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { keepVideo } from '../../project/src/versions'
import { renderTo } from '../../project/src/versions.fakes'
import {
  lockOf,
  mapEntry,
  recordOf,
  toDirection,
  toDiscovery,
  type Body,
} from '../../project/src/entries.fakes'

export interface FakeVideo {
  folder: string
  write(path: string, content: unknown): void
  record(...bodies: Body[]): void
  /** Keeps a video of this part of the song, in seconds. */
  keep(from: number, to: number, content?: Uint8Array): Promise<void>
}

/** In this folder, or in one that nothing else is beside. */
export function fakeVideo(
  folder = join(mkdtempSync(join(tmpdir(), 'review-')), 'boat')
): FakeVideo {
  mkdirSync(folder, { recursive: true })
  const write = (path: string, content: unknown) => {
    const file = join(folder, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(
      file,
      typeof content === 'string' ? content : JSON.stringify(content)
    )
  }
  const video = join(folder, 'video.mp4')
  return {
    ...{ folder, write },
    record: (...bodies) => write('agreements/decisions.json', recordOf(bodies)),
    async keep(from, to, content) {
      const frameRate = 24
      const pictures = {
        first: from * frameRate,
        count: (to - from) * frameRate,
      }
      await renderTo(video, content ?? `${from} to ${to}`, {
        ...pictures,
        frameRate,
      })
      await keepVideo(folder, video, '2027-01-02T10:00:00.000Z')
    },
  }
}

/** Entries 1 to 4: two scenes and a look, which is locked. */
export const BEGUN: readonly Body[] = [
  toDiscovery,
  toDirection,
  mapEntry({
    adds: [
      { area: 'directions', name: 'Cut paper' },
      { area: 'story', name: 'Intro' },
      { area: 'story', name: 'Verse 1' },
    ],
  }),
  lockOf('directions/Cut paper'),
]

export const scene = (name: string, from: number, to: number) => ({
  ...{ name, from, to },
  what: `${name} happens`,
})
export const shot = (name: string, from: number, to: number) => ({
  ...{ name, from, to, still: from + 1 },
  ...{ what: `${name} is seen`, alt: `A picture of ${name}` },
})

/** Writes the files of a review with two scenes and three shots. */
export function writeReview({ write }: FakeVideo): void {
  write('review/review.json', { title: 'Paper Boat' })
  write('review/acts.json', [
    { name: 'Leaving', scenes: [scene('Intro', 0, 10)] },
    { name: 'Far out', scenes: [scene('Verse 1', 10, 30)] },
  ])
  write('review/shots.json', [
    shot('dawn', 0, 10),
    shot('boat', 10, 20),
    shot('words', 20, 30),
  ])
}
