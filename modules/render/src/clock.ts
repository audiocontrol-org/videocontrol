/** Which picture belongs to a time, and the time to write for a picture. */
import {
  nearestPicture,
  stepNumber,
  stepsUntil,
  stepTime,
  type Animation,
} from '@videocontrol/animation'

/** The picture due at a time in the sound, kept inside the animation. */
export function frameDueAt(
  seconds: number,
  animation: Pick<Animation, 'frameRate' | 'seconds'>
): number {
  return nearestPicture(animation, stepNumber(seconds, animation.frameRate))
}

/**
 * A time in seconds at which this picture is on screen. It is rounded up,
 * because a time rounded down belongs to the picture before. Two decimals are
 * enough below 100 pictures a second, and faster animations get more.
 */
export function timeText(
  frame: number,
  { frameRate }: Pick<Animation, 'frameRate'>
): string {
  const decimals = Math.max(2, Math.floor(Math.log10(frameRate)) + 1)
  const unit = 10 ** decimals
  const rounded = stepsUntil(stepTime(frame, frameRate), unit)
  return stepTime(rounded, unit).toFixed(decimals)
}
