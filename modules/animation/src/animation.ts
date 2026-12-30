/** What an animation is: a function of time, and the files that it needs. */
import { aboveZero, wholeAboveZero, wholeNumber } from './check'
import type { ChosenEffect } from './effects'
import type { Paper } from './paper/paper'
import type { Press } from './press/press'
import type { Word } from './words/wordList'

/** The paths are relative to the folder of the animation's file. */
export interface AnimationFiles {
  sound: string
  words?: string
  /** The name of each font family, and its file. */
  fonts: Record<string, string>
  images: Record<string, string>
}

/** What an animation may draw with. All files are loaded. */
export interface Stage {
  /**
   * The size of the animation in pixels, also when a preview draws it smaller. This
   * is not where to place things: positions on the paper are in a space that is
   * SPACE_WIDTH (1280) wide, whatever the size.
   */
  width: number
  height: number
  /** Pictures per second, as letterLight needs it. */
  frameRate: number
  seed: number
  /** Draw each picture with the paper or with the press. */
  paper: Paper
  press: Press
  words: readonly Word[]
  images: Record<string, ImageBitmap>
  /** From 0 to 1, over the 0.1 s around a time. */
  loudness(time: number): number
}

export interface Animation {
  width: number
  height: number
  frameRate: number
  seconds: number
  seed: number
  files: AnimationFiles
  /** Applied in this order. An empty list leaves the picture as it is. */
  effects: readonly ChosenEffect[]
  /** Returns the function that puts a time on the paper. */
  create(stage: Stage): (time: number) => void
}

type Length = Pick<Animation, 'frameRate' | 'seconds'>

/** A length this close to a whole number of pictures is only rounded. */
const TOLERANCE = 1e-6

/** Videos in the common format yuv420p need even sizes. */
function checkSide(value: number, name: string): void {
  wholeAboveZero(value, name)
  if (value % 2 !== 0) throw new Error(`The ${name} must be even, not ${value}`)
}

export function pictureCount({ frameRate, seconds }: Length): number {
  return Math.round(seconds * frameRate)
}

/** The number of the last picture, from 0. */
export function lastPicture(animation: Length): number {
  return pictureCount(animation) - 1
}

/** Throws unless the animation has a picture with this number, from 0. */
export function checkPicture(animation: Length, n: number): void {
  const last = lastPicture(animation)
  if (!Number.isInteger(n) || n < 0 || n > last) {
    throw new Error(
      `There is no picture ${n} in this animation, only 0 to ${last}`
    )
  }
}

/** The picture of the animation that is nearest to this number. */
export function nearestPicture(animation: Length, n: number): number {
  return Math.min(lastPicture(animation), Math.max(0, n))
}

/** Checks an animation and returns it. */
export function defineAnimation(animation: Animation): Animation {
  checkSide(animation.width, 'width')
  checkSide(animation.height, 'height')
  aboveZero(animation.frameRate, 'frame rate')
  aboveZero(animation.seconds, 'length in seconds')
  wholeNumber(animation.seed, 'seed')
  const exact = animation.seconds * animation.frameRate
  const count = pictureCount(animation)
  if (count === 0 || Math.abs(exact - count) > TOLERANCE) {
    throw new Error(
      `An animation must be a whole number of pictures long, but ${animation.seconds} s at ${animation.frameRate} pictures per second are ${exact} pictures`
    )
  }
  return animation
}
