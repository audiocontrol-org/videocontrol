/** Which picture belongs to a time, and the time to write for a picture. */
import {
  nearestPicture,
  stepNumber,
  stepTime,
  type Scene,
} from '@videocontrol/scene'

/** The picture due at a time in the sound, kept inside the scene. */
export function frameDueAt(
  seconds: number,
  scene: Pick<Scene, 'frameRate' | 'seconds'>
): number {
  return nearestPicture(scene, stepNumber(seconds, scene.frameRate))
}

/** Rounding errors, in the last decimal, that do not count as more. */
const TOLERANCE = 1e-6

/**
 * A time in seconds at which this picture is on screen. It is rounded up,
 * because a time rounded down belongs to the picture before. Two decimals are
 * enough below 100 pictures a second, and faster scenes get more.
 */
export function timeText(
  frame: number,
  { frameRate }: Pick<Scene, 'frameRate'>
): string {
  const decimals = Math.max(2, Math.floor(Math.log10(frameRate)) + 1)
  const unit = 10 ** decimals
  const time = stepTime(frame, frameRate)
  const rounded = Math.ceil(time * unit - TOLERANCE) / unit
  return rounded.toFixed(decimals)
}
