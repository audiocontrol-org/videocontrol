import { describe, expect, it } from 'vitest'
import {
  checkPicture,
  defineScene,
  nearestPicture,
  pictureCount,
  type Scene,
} from './scene'

const SCENE: Scene = {
  width: 1920,
  height: 1080,
  frameRate: 24,
  seconds: 8,
  seed: 1,
  files: { sound: 'sound.wav', fonts: {}, images: {} },
  effects: [],
  create: () => () => undefined,
}

describe('defineScene', () => {
  it('returns a good scene as it is', () => {
    expect(defineScene(SCENE)).toBe(SCENE)
  })

  it.each(['width', 'height'] as const)(
    'refuses a %s that is odd or not positive',
    (side) => {
      for (const value of [1079, 0, -2, 10.5, NaN]) {
        expect(() => defineScene({ ...SCENE, [side]: value })).toThrow(
          `The ${side} must be`
        )
      }
    }
  )

  it('refuses a frame rate or a length that is not positive', () => {
    for (const value of [0, -1, NaN, Infinity]) {
      expect(() => defineScene({ ...SCENE, frameRate: value })).toThrow(
        'The frame rate must be above 0'
      )
      expect(() => defineScene({ ...SCENE, seconds: value })).toThrow(
        'The length in seconds must be above 0'
      )
    }
  })

  it('refuses a length that is not a whole number of pictures', () => {
    expect(() => defineScene({ ...SCENE, seconds: 8.01 })).toThrow(
      '8.01 s at 24 pictures per second are 192.24 pictures'
    )
    expect(() => defineScene({ ...SCENE, seconds: 0.0000001 })).toThrow(
      'whole number of pictures'
    )
  })

  it('accepts a length that is whole apart from rounding', () => {
    const scene = { ...SCENE, frameRate: 30000 / 1001, seconds: 1001 / 300 }
    expect(pictureCount(defineScene(scene))).toBe(100)
  })

  it('refuses a seed that is not whole', () => {
    expect(() => defineScene({ ...SCENE, seed: 0.5 })).toThrow('The seed must')
  })
})

describe('checkPicture', () => {
  it('accepts the pictures of the scene and no others', () => {
    checkPicture(SCENE, 0)
    checkPicture(SCENE, 191)
    for (const n of [-1, 192, 1.5, NaN]) {
      expect(() => checkPicture(SCENE, n)).toThrow(
        `There is no picture ${n} in this scene, only 0 to 191`
      )
    }
  })
})

describe('nearestPicture', () => {
  it('stays inside the scene', () => {
    const near = [-5, 0, 100, 191, 192, 900].map((n) =>
      nearestPicture(SCENE, n)
    )
    expect(near).toEqual([0, 0, 100, 191, 191, 191])
  })
})
