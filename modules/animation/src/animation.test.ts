import { describe, expect, it } from 'vitest'
import {
  checkPicture,
  defineAnimation,
  nearestPicture,
  pictureCount,
  type Animation,
} from './animation'

const ANIMATION: Animation = {
  width: 1920,
  height: 1080,
  frameRate: 24,
  seconds: 8,
  seed: 1,
  files: { sound: 'sound.wav', fonts: {}, images: {} },
  effects: [],
  create: () => () => undefined,
}

describe('defineAnimation', () => {
  it('returns a good animation as it is', () => {
    expect(defineAnimation(ANIMATION)).toBe(ANIMATION)
  })

  it.each(['width', 'height'] as const)(
    'refuses a %s that is odd or not positive',
    (side) => {
      for (const value of [1079, 0, -2, 10.5, NaN]) {
        expect(() => defineAnimation({ ...ANIMATION, [side]: value })).toThrow(
          `The ${side} must be`
        )
      }
    }
  )

  it('refuses a frame rate or a length that is not positive', () => {
    for (const value of [0, -1, NaN, Infinity]) {
      expect(() => defineAnimation({ ...ANIMATION, frameRate: value })).toThrow(
        'The frame rate must be above 0'
      )
      expect(() => defineAnimation({ ...ANIMATION, seconds: value })).toThrow(
        'The length in seconds must be above 0'
      )
    }
  })

  it('refuses a length that is not a whole number of pictures', () => {
    expect(() => defineAnimation({ ...ANIMATION, seconds: 8.01 })).toThrow(
      '8.01 s at 24 pictures per second are 192.24 pictures'
    )
    expect(() => defineAnimation({ ...ANIMATION, seconds: 0.0000001 })).toThrow(
      'whole number of pictures'
    )
  })

  it('accepts a length that is whole apart from rounding', () => {
    const animation = {
      ...ANIMATION,
      frameRate: 30000 / 1001,
      seconds: 1001 / 300,
    }
    expect(pictureCount(defineAnimation(animation))).toBe(100)
  })

  it('refuses a seed that is not whole', () => {
    expect(() => defineAnimation({ ...ANIMATION, seed: 0.5 })).toThrow(
      'The seed must'
    )
  })
})

describe('checkPicture', () => {
  it('accepts the pictures of the animation and no others', () => {
    checkPicture(ANIMATION, 0)
    checkPicture(ANIMATION, 191)
    for (const n of [-1, 192, 1.5, NaN]) {
      expect(() => checkPicture(ANIMATION, n)).toThrow(
        `There is no picture ${n} in this animation, only 0 to 191`
      )
    }
  })
})

describe('nearestPicture', () => {
  it('stays inside the animation', () => {
    const near = [-5, 0, 100, 191, 192, 900].map((n) =>
      nearestPicture(ANIMATION, n)
    )
    expect(near).toEqual([0, 0, 100, 191, 191, 191])
  })
})
