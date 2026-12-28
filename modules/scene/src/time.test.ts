import { describe, expect, it } from 'vitest'
import { between, stepped, stepsUntil } from './time'

describe('stepped', () => {
  it('holds the time until the next step', () => {
    expect(stepped(0.99, 12)).toBe(11 / 12)
    expect(stepped(1, 12)).toBe(1)
    expect(stepped(-0.01, 12)).toBe(-1 / 12)
  })

  it.each<[string, (n: number) => number]>([
    ['n / 24', (n) => n / 24],
    ['n times 1 / 24', (n) => n * (1 / 24)],
    ['a start of 62.4 taken off again', (n) => 62.4 + n / 24 - 62.4],
  ])('is right for every picture, timed as %s', (_name, timeOf) => {
    const wrong = Array.from({ length: 5001 }, (_value, n) => n).filter(
      (n) => stepped(timeOf(n), 12) !== Math.floor(n / 2) / 12
    )

    expect(wrong).toEqual([])
  })

  it.each([
    [Number.NaN, 12],
    [1, 0],
    [1, Number.POSITIVE_INFINITY],
  ])('refuses time %d at %d steps a second', (time, perSecond) => {
    expect(() => stepped(time, perSecond)).toThrow('must be')
  })
})

describe('stepsUntil', () => {
  it('counts a step that has only begun', () => {
    expect([0, 1.99, 2, 2.01].map((t) => stepsUntil(t, 24))).toEqual([
      0, 48, 48, 49,
    ])
  })

  it('counts n at n / 30, also when rounding made it more', () => {
    const wrong = Array.from({ length: 5001 }, (_value, n) => n).filter(
      (n) =>
        stepsUntil(n / 30, 30) !== n ||
        stepsUntil(62.4 + n / 30 - 62.4, 30) !== n
    )
    expect(wrong).toEqual([])
  })
})

describe('between', () => {
  it('is 0 up to the start and 1 from the end', () => {
    expect([1, 2, 6, 7].map((t) => between(t, 2, 6))).toEqual([0, 0, 1, 1])
  })

  it('is half way in the middle, and eased', () => {
    expect(between(4, 2, 6)).toBe(0.5)
    expect(between(3, 2, 6)).toBeCloseTo(0.15625, 12)
  })

  it('has no speed at either end', () => {
    expect(between(2.001, 2, 6)).toBeLessThan(1e-6)
    expect(between(5.999, 2, 6)).toBeGreaterThan(1 - 1e-6)
  })

  it.each([
    [1, 2, 2],
    [1, 3, 2],
    [Number.NaN, 2, 3],
    [1, Number.NaN, 3],
    [1, 2, Number.POSITIVE_INFINITY],
  ])('refuses time %d from %d to %d', (time, from, to) => {
    expect(() => between(time, from, to)).toThrow('must')
  })
})
