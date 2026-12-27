import { describe, expect, it } from 'vitest'
import { normal, poisson, seededRandom, type Random } from './random'

const take = (random: Random, count = 8): number[] =>
  Array.from({ length: count }, () => random())

describe('seededRandom', () => {
  it('repeats for the same seed and keys', () => {
    expect(take(seededRandom(7, 2, 3))).toEqual(take(seededRandom(7, 2, 3)))
  })

  it.each<[string, Random]>([
    ['another seed', seededRandom(8, 2, 3)],
    ['another first key', seededRandom(7, 4, 3)],
    ['another last key', seededRandom(7, 2, 4)],
    ['the keys swapped', seededRandom(7, 3, 2)],
    ['one key less', seededRandom(7, 2)],
    ['one key of 0 more', seededRandom(7, 2, 3, 0)],
  ])('differs for %s', (_name, other) => {
    expect(take(other)).not.toEqual(take(seededRandom(7, 2, 3)))
  })

  it('gives numbers in [0, 1) that are spread evenly', () => {
    const numbers = take(seededRandom(1), 10_000)

    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...numbers)).toBeLessThan(1)
    const mean = numbers.reduce((sum, n) => sum + n, 0) / numbers.length
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.02)
  })

  it.each<[number, number[]]>([
    [1.5, []],
    [1, [0.5]],
    [Number.NaN, []],
  ])('refuses the seed %d with the keys %j', (seed, keys) => {
    expect(() => seededRandom(seed, ...keys)).toThrow('whole number')
  })
})

/** The mean and the standard deviation of many numbers from one source. */
function spread(next: (random: Random) => number) {
  const random = seededRandom(2)
  const numbers = Array.from({ length: 20_000 }, () => next(random))
  const mean = numbers.reduce((sum, n) => sum + n, 0) / numbers.length
  const variance =
    numbers.reduce((sum, n) => sum + (n - mean) ** 2, 0) / numbers.length
  return { mean, deviation: Math.sqrt(variance) }
}

describe('normal', () => {
  it('spreads around 0 with a deviation of 1', () => {
    const { mean, deviation } = spread(normal)

    expect(mean).toBeCloseTo(0, 1)
    expect(deviation).toBeCloseTo(1, 1)
  })
})

describe('poisson', () => {
  it('counts whole events around the mean', () => {
    const { mean, deviation } = spread((random) => poisson(random, 4))

    expect(mean).toBeCloseTo(4, 1)
    expect(deviation).toBeCloseTo(2, 1)
    expect(Number.isInteger(poisson(seededRandom(1), 4))).toBe(true)
    expect(poisson(seededRandom(1), 0)).toBe(0)
  })
})
