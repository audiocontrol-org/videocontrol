import { pictureCount } from '@videocontrol/animation'
import { describe, expect, it } from 'vitest'
import { frameDueAt, timeText } from '@/clock'

const SONG = { frameRate: 24, seconds: 600 }

const numbers = (count: number) =>
  Array.from({ length: count }, (_value, n) => n)

describe('frameDueAt', () => {
  it('gives the picture that is on screen at a time', () => {
    expect(frameDueAt(0, SONG)).toBe(0)
    expect(frameDueAt(82.6, SONG)).toBe(1982)
  })

  it('gives picture n at exactly n / 24', () => {
    const wrong = numbers(5001).filter((n) => frameDueAt(n / 24, SONG) !== n)
    expect(wrong).toEqual([])
  })

  it('stays inside the animation', () => {
    const animation = { frameRate: 24, seconds: 8 }
    expect([-5, -0.001].map((t) => frameDueAt(t, animation))).toEqual([0, 0])
    expect([8, 8.1, 900].map((t) => frameDueAt(t, animation))).toEqual([
      191, 191, 191,
    ])
  })
})

describe('timeText', () => {
  it.each([
    [0, 24, '0.00'],
    [1, 24, '0.05'],
    [24, 24, '1.00'],
    [33, 30, '1.10'],
    [1982, 24, '82.59'],
    [1, 240, '0.005'],
  ])('writes picture %d at %d a second as %s', (n, frameRate, text) => {
    expect(timeText(n, { frameRate })).toBe(text)
  })

  it.each([12, 24, 25, 30000 / 1001, 30, 60, 99, 100, 120, 240])(
    'leads back to each picture of 10 minutes at %d a second',
    (frameRate) => {
      const count = Math.floor(600 * frameRate)
      const animation = { frameRate, seconds: count / frameRate }
      expect(pictureCount(animation)).toBe(count)
      const wrong = numbers(count).filter(
        (n) => frameDueAt(Number(timeText(n, animation)), animation) !== n
      )
      expect(wrong).toEqual([])
    }
  )
})
