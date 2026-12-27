import { FILM_FRAME_RATE } from '@videocontrol/video-core'
import { stepNumber } from './time'

/**
 * The effects that change a little all the time were tuned at 60 pictures per
 * second, and their settings still count in ticks of that length.
 */
export const TICKS_PER_SECOND = 60

/** How many ticks pass between two pictures. */
export const TICKS_PER_PICTURE = TICKS_PER_SECOND / FILM_FRAME_RATE

/** The number of the film frame that is due after some time, from 0. */
export function filmFrameAt(milliseconds: number): number {
  return stepNumber(milliseconds / 1000, FILM_FRAME_RATE)
}
