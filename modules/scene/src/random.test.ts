import { describe, expect, it } from 'vitest'
import { seededRandom, type Random } from './random'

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
