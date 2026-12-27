import { FILM_FRAME_RATE } from '@videocontrol/video-core'

/**
 * How many ticks of 1/60 second pass between two pictures. The effects that
 * change a little with every picture were tuned at 60 pictures per second, and
 * their settings still count in these ticks.
 */
export const TICKS_PER_PICTURE = 60 / FILM_FRAME_RATE

/** Turns the share that is left after each tick into that for each picture. */
export function sharePerPicture(sharePerTick: number): number {
  return sharePerTick ** TICKS_PER_PICTURE
}
