/** Times of the song, and what is there at each. */
import type { Review, Scene, Shot } from '@/view'

type Span = { from: number; to: number }

/** Such as "2:05". */
export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

export const timeOf = ({ from, to }: Span): string =>
  `${clock(from)} to ${clock(to)}`

/** The last one that has begun, or the first one if none has. */
export const latestAt = <Part extends { from: number }>(
  parts: readonly Part[],
  time: number
): Part | undefined =>
  parts.filter(({ from }) => from <= time).at(-1) ?? parts[0]

/**
 * Where a part begins, as far as the video shows it: the beginning of the video
 * if the part has begun before. Undefined if none of it is shown.
 */
export function startIn(video: Span, { from, to }: Span): number | undefined {
  const start = Math.max(from, video.from)
  return start < Math.min(to, video.to) ? start : undefined
}

/** How far a time is along scenes that stand beside each other, from 0 to 1. */
export function shareAt(scenes: readonly Span[], time: number): number {
  const lengthUntil = (end: number) =>
    scenes.reduce(
      (sum, { from, to }) => sum + Math.max(0, Math.min(end, to) - from),
      0
    )
  return lengthUntil(time) / lengthUntil(Infinity)
}

/**
 * Where a time of the song is in the file of a video. A little later, so that
 * the player does not show the last picture of the shot before.
 */
export const placeIn = (video: Span, time: number): number =>
  Math.max(0, time - video.from) + 0.01

export function videoText({ video, length }: Pick<Review, 'video' | 'length'>) {
  if (!video) return 'No video was kept yet.'
  if (video.from > 0) return `${timeOf(video)}, of ${clock(length)}.`
  return video.to < length
    ? `The first ${clock(video.to)}, of ${clock(length)}.`
    : `All of it, ${clock(length)}.`
}

export const scenesOf = ({ acts }: Pick<Review, 'acts'>): readonly Scene[] =>
  acts.flatMap(({ scenes }) => scenes)

export const shotsOf = (review: Pick<Review, 'acts'>): readonly Shot[] =>
  scenesOf(review).flatMap(({ shots }) => shots)
