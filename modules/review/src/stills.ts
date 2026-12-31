/** Stills, each taken from the video that is shown. */
import { mkdir, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { stepNumber } from '@videocontrol/animation'
import { ifThere, startFfmpeg, writeWhole } from '@videocontrol/command'
import { shotsIn, spanOf, type Version } from '@videocontrol/project'
import { reviewIn } from '@/files'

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

/** Makes those that are not there yet. Returns how many it made. */
export async function takeStills(
  folder: string,
  { name, pictures }: Version,
  video: string,
  times: readonly number[]
): Promise<number> {
  const missing: number[] = []
  for (const still of new Set(times)) {
    if (!(await ifThere(stat(stillPath(folder, name, still)))))
      missing.push(still)
  }
  const waiting = [...missing]
  async function work(): Promise<void> {
    for (let still = waiting.shift(); still !== undefined; ) {
      const output = stillPath(folder, name, still)
      await mkdir(dirname(output), { recursive: true })
      const at = String(seekTo(still, pictures))
      await writeWhole(output, (unfinished) =>
        startFfmpeg([
          ...['-ss', at, '-i', video, '-frames:v', '1'],
          ...['-vf', `scale='min(${WIDTH},iw)':-2`, '-q:v', '3', unfinished],
        ]).finish()
      )
      still = waiting.shift()
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  return missing.length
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
