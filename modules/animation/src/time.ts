import { aboveZero, finite } from './check'
import { ramp } from './ramp'

/** A time that is this close to the next step, in steps, counts as it. */
const TOLERANCE = 1e-6

/**
 * How many whole steps have passed at a time, at so many steps a second. A time
 * that rounding left a hair before a step is in that step.
 */
export function stepNumber(seconds: number, perSecond: number): number {
  return Math.floor(seconds * perSecond + TOLERANCE)
}

/**
 * How many steps it takes to reach a time, the last of them perhaps not whole.
 * A time that rounding left a hair after a step needs no other one.
 */
export function stepsUntil(seconds: number, perSecond: number): number {
  // Without the last part, 0 seconds would be -0 steps
  return Math.ceil(seconds * perSecond - TOLERANCE) + 0
}

/** When a step begins, in seconds. A picture of an animation is such a step. */
export function stepTime(step: number, perSecond: number): number {
  return step / perSecond
}

/** The time of the last step, for what moves only so many times a second. */
export function stepped(time: number, perSecond: number): number {
  finite(time, 'time')
  aboveZero(perSecond, 'steps per second')
  return stepTime(stepNumber(time, perSecond), perSecond)
}

/** 0 up to from, 1 from to on, and in between a curve with no speed at its ends. */
export function between(time: number, from: number, to: number): number {
  finite(time, 'time')
  finite(from, 'start of a change')
  finite(to, 'end of a change')
  if (from >= to) {
    throw new Error(`A change must start before it ends, not ${from} and ${to}`)
  }
  const share = ramp(time, from, to)
  return share * share * (3 - 2 * share)
}
