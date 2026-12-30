/** Which pictures the times in a command stand for. */
import {
  pictureCount,
  stepNumber,
  stepsUntil,
  type Animation,
} from '@videocontrol/animation'
import { frameDueAt } from '@/clock'

type Length = Pick<Animation, 'frameRate' | 'seconds'>

const DECIMAL = /^-?(\d+(\.\d*)?|\.\d+)$/

/** Reads the value of an option as a time that is not before the animation. */
function timeOf(option: string, text: string): number {
  if (!DECIMAL.test(text)) {
    throw new Error(
      `${option} must be a time in seconds, such as 82.6, not "${text}"`
    )
  }
  const seconds = Number(text)
  if (seconds < 0) throw new Error(`${option} must be 0 or more, not ${text}`)
  return seconds
}

/** The picture that the preview shows at this time. */
export function pictureAt(animation: Length, at: string): number {
  const seconds = timeOf('--at', at)
  if (seconds >= animation.seconds) {
    throw new Error(
      `--at must be before the end of the animation, which is ${animation.seconds} s long, not ${at}`
    )
  }
  return frameDueAt(seconds, animation)
}

/**
 * The pictures between two times, or up to an end of the animation. A picture that
 * is only partly between them counts.
 */
export function pictureRange(
  animation: Length,
  from?: string,
  to?: string
): { first: number; count: number } {
  const { frameRate, seconds } = animation
  const start = from === undefined ? 0 : timeOf('--from', from)
  const end = to === undefined ? seconds : timeOf('--to', to)
  const last =
    to === undefined ? pictureCount(animation) : stepsUntil(end, frameRate)
  if (last > pictureCount(animation)) {
    throw new Error(
      `--to is ${to}, but the animation is only ${seconds} s long`
    )
  }
  const first = stepNumber(start, frameRate)
  const count = last - first
  if (start >= end || count < 1) {
    throw new Error(
      to === undefined
        ? `--from is ${from}, but the animation is only ${seconds} s long`
        : `--from must be before --to, not ${from ?? 0} and ${to}`
    )
  }
  return { first, count }
}
