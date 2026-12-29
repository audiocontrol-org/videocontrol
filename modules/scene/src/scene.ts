/** What a scene is: a function of time, and the files that it needs. */
import { aboveZero, wholeAboveZero, wholeNumber } from './check'
import type { ChosenEffect } from './effects'
import type { Paper } from './paper/paper'
import type { Press } from './press/press'
import type { Word } from './words/wordList'

/** The paths are relative to the folder of the scene's file. */
export interface SceneFiles {
  sound: string
  words?: string
  /** The name of each font family, and its file. */
  fonts: Record<string, string>
  images: Record<string, string>
}

/** What a scene may draw with. All files are loaded. */
export interface Stage {
  /**
   * The size of the scene in pixels, also when a preview draws it smaller. This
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

export interface Scene {
  width: number
  height: number
  frameRate: number
  seconds: number
  seed: number
  files: SceneFiles
  /** Applied in this order. An empty list leaves the picture as it is. */
  effects: readonly ChosenEffect[]
  /** Returns the function that puts a time on the paper. */
  create(stage: Stage): (time: number) => void
}

type Length = Pick<Scene, 'frameRate' | 'seconds'>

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
export function lastPicture(scene: Length): number {
  return pictureCount(scene) - 1
}

/** Throws unless the scene has a picture with this number, from 0. */
export function checkPicture(scene: Length, n: number): void {
  const last = lastPicture(scene)
  if (!Number.isInteger(n) || n < 0 || n > last) {
    throw new Error(`There is no picture ${n} in this scene, only 0 to ${last}`)
  }
}

/** The picture of the scene that is nearest to this number. */
export function nearestPicture(scene: Length, n: number): number {
  return Math.min(lastPicture(scene), Math.max(0, n))
}

/** Checks a scene and returns it. */
export function defineScene(scene: Scene): Scene {
  checkSide(scene.width, 'width')
  checkSide(scene.height, 'height')
  aboveZero(scene.frameRate, 'frame rate')
  aboveZero(scene.seconds, 'length in seconds')
  wholeNumber(scene.seed, 'seed')
  const exact = scene.seconds * scene.frameRate
  const count = pictureCount(scene)
  if (count === 0 || Math.abs(exact - count) > TOLERANCE) {
    throw new Error(
      `A scene must be a whole number of pictures long, but ${scene.seconds} s at ${scene.frameRate} pictures per second are ${exact} pictures`
    )
  }
  return scene
}
