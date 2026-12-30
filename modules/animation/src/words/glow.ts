/** How bright the light behind the letters of a word is. */
import { aboveZero, finite } from '../check'
import { ramp } from '../ramp'
import { SPACE_WIDTH } from '../space'
import type { PlacedLetter } from './track'
import type { Word } from './wordList'

const WAITING = 0.44
const SUNG = 1
/** Seconds that the light takes to come on. */
const RISE = 0.14
/** After the end of a word the light waits, then goes down slowly. */
const HOLD = 0.35
const FALL = 1.3
const FALLEN = 0.5

/**
 * The light of a word at a time. It is half way up half a picture before the
 * start, so that the word lights in the picture nearest its start.
 */
export function glowAt(word: Word, time: number, frameRate: number): number {
  finite(time, 'time')
  aboveZero(frameRate, 'frame rate')
  const middle = word.start - 0.5 / frameRate
  const up = ramp(time, middle - RISE / 2, middle + RISE / 2)
  const down = ramp(time, word.end + HOLD, word.end + HOLD + FALL)
  return WAITING + (SUNG - WAITING) * up - FALLEN * down
}

/** How much of its light a letter keeps near the edges of the picture. */
export function edgeGlow(x: number, width: number): number {
  finite(x, 'place of a letter')
  aboveZero(width, 'width of the picture')
  return ramp(x, -20, 130) * (1 - ramp(x, width - 200, width + 20))
}

/** The light of a letter where it stands: that of its word, less at the edges. */
export const letterLight = (
  { word, x }: Pick<PlacedLetter, 'word' | 'x'>,
  time: number,
  frameRate: number
): number => glowAt(word, time, frameRate) * edgeGlow(x, SPACE_WIDTH)
