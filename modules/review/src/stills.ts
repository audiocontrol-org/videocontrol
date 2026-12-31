/** Stills, each taken from the video that is shown. */
import { join } from 'node:path'
import { stepNumber } from '@videocontrol/animation'
import { shotsIn, spanOf, type Version } from '@videocontrol/project'
import { reviewIn } from '@/files'
import { makeOnce } from '@/makeOnce'

/** Wide enough for a big screen that shows two beside each other. */
const WIDTH = 1280
/** How many are made at the same time. */
const AT_ONCE = 4

/** Git leaves this folder out: it can be made again at any time. */
export const STILLS = 'review/stills'

export const stillPath = (
  folder: string,
  version: string,
  still: number
): string => join(reviewIn(folder), 'stills', version, `${still}.jpg`)

/**
 * Where to look in the file of a video for a time of the song, in seconds. It is
 * half a picture early, because ffmpeg takes the first one that is not before.
 */
export function seekTo(
  still: number,
  { first, frameRate }: Version['pictures']
): number {
  const picture = stepNumber(still, frameRate) - first
  return Math.max(0, (picture - 0.5) / frameRate)
}

/** The times of those that a version can show, in the order of the storyboard. */
export function timesIn(
  { pictures }: Version,
  shots: readonly { still: number }[]
): readonly number[] {
  const { from, to } = spanOf(pictures)
  return shots
    .map(({ still }) => still)
    .filter((still) => still >= from && still < to)
}

/** Has ffmpeg take one picture of a film, at a time of its file in seconds. */
export const pictureAt = (film: string, time: number): readonly string[] => [
  ...['-ss', String(time), '-i', film, '-frames:v', '1'],
  ...['-vf', `scale='min(${WIDTH},iw)':-2`, '-q:v', '3'],
]

/** Makes those that are not there yet. Returns how many it made. */
export async function takeStills(
  folder: string,
  { name, pictures }: Version,
  video: string,
  times: readonly number[]
): Promise<number> {
  const waiting = [...new Set(times)]
  let made = 0
  async function work(): Promise<void> {
    for (let still = waiting.shift(); still !== undefined; ) {
      const isNew = await makeOnce(
        stillPath(folder, name, still),
        pictureAt(video, seekTo(still, pictures))
      )
      if (isNew) made += 1
      still = waiting.shift()
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  return made
}

/** Where the first one is that a version shows. Undefined if it shows none. */
export async function firstStill(
  folder: string,
  version: Version,
  video: string
): Promise<string | undefined> {
  const [first] = timesIn(version, await shotsIn(folder))
  if (first === undefined) return undefined
  await takeStills(folder, version, video, [first])
  return stillPath(folder, version.name, first)
}
