import { describe, expect, it } from 'vitest'
import { edgeGlow, glowAt, letterLight } from './glow'

const word = (start: number, end = start + 0.5) => ({
  text: 'blorp',
  start,
  end,
  line: 0,
})

describe('glowAt', () => {
  it.each([24, 30, 60])(
    'lights a word in the picture nearest its start, at %d a second',
    (rate) => {
      for (let i = 0; i < 200; i++) {
        // Starts all over a picture, none of them exactly half way
        const start = (240 + i * 7 + (i + 0.25) / 200) / rate
        let n = 0
        // The bound is past every start, so that a glow that stays low fails
        while (n < 2000 && glowAt(word(start), n / rate, rate) < 0.72) n++

        expect(n).toBe(Math.round(start * rate))
      }
    }
  )

  it('rises in a straight line over 0.14 seconds', () => {
    const middle = 10 - 0.5 / 24
    const at = (time: number) => glowAt(word(10), time, 24)

    expect(at(middle - 0.07)).toBeCloseTo(0.44, 9)
    expect(at(middle - 0.035)).toBeCloseTo(0.58, 9)
    expect(at(middle)).toBeCloseTo(0.72, 9)
    expect(at(middle + 0.07)).toBeCloseTo(1, 9)
  })

  it('goes down by 0.50 over 1.3 seconds, from 0.35 after the end', () => {
    const at = (time: number) => glowAt(word(10, 11), time, 24)

    expect(at(0)).toBeCloseTo(0.44, 9)
    expect(at(11.35)).toBeCloseTo(1, 9)
    expect(at(12)).toBeCloseTo(0.75, 9)
    expect(at(12.65)).toBeCloseTo(0.5, 9)
    expect(at(100)).toBeCloseTo(0.5, 9)
  })

  it.each([
    [Number.NaN, 24],
    [1, 0],
  ])('refuses time %d at %d pictures a second', (time, rate) => {
    expect(() => glowAt(word(1), time, rate)).toThrow('must be')
  })
})

describe('edgeGlow', () => {
  it('fades in from the left edge and out to the right edge', () => {
    const at = (x: number) => edgeGlow(x, 1280)

    expect([-100, -20, 130, 640, 1080, 1300, 1400].map(at)).toEqual([
      0, 0, 1, 1, 1, 0, 0,
    ])
    expect(at(55)).toBeCloseTo(0.5, 9)
    expect(at(1190)).toBeCloseTo(0.5, 9)
  })

  it.each([
    [Number.NaN, 1280],
    [0, 0],
  ])('refuses x %d in a width of %d', (x, width) => {
    expect(() => edgeGlow(x, width)).toThrow('must be')
  })
})

describe('letterLight', () => {
  const at = (x: number, time: number) =>
    letterLight({ word: word(10), x }, time, 24)

  it('is that of the word in the middle of the picture', () => {
    expect(at(640, 0)).toBeCloseTo(0.44, 9)
    expect(at(640, 10.2)).toBe(1)
  })

  it('is less near the edges of the space of the paper', () => {
    expect(at(55, 10.2)).toBeCloseTo(0.5, 9)
    expect(at(1190, 0)).toBeCloseTo(0.22, 9)
    expect(at(1300, 10.2)).toBe(0)
  })
})
