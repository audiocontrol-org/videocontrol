import { describe, expect, it } from 'vitest'
import { seededRandom } from '../random'
import { smoothNoise } from './noise'

const SIZE = 64

function statistics(values: Float32Array) {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  const variance =
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length
  return { mean, deviation: Math.sqrt(variance) }
}

/** How alike values are that lie one step apart, from -1 to 1. */
function likeness(values: Float32Array, dx: number, dy: number): number {
  const { mean, deviation } = statistics(values)
  let sum = 0
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const other = ((y + dy) % SIZE) * SIZE + ((x + dx) % SIZE)
      sum += (values[y * SIZE + x] - mean) * (values[other] - mean)
    }
  }
  return sum / values.length / deviation ** 2
}

const noise = (sigma: number, seed = 1) =>
  smoothNoise(seededRandom(seed), SIZE, sigma, 0.013)

describe('smoothNoise', () => {
  it('has a mean of 0 and the deviation asked for', () => {
    const { mean, deviation } = statistics(noise(1.6))

    expect(mean).toBeCloseTo(0, 6)
    expect(deviation).toBeCloseTo(0.013, 6)
  })

  it('gets softer with sigma, sideways and downwards', () => {
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
    ]) {
      expect(likeness(noise(0.5), dx, dy)).toBeLessThan(0.4)
      expect(likeness(noise(2.4), dx, dy)).toBeGreaterThan(0.9)
    }
  })

  it('is as soft across the edges as inside, so that it can repeat', () => {
    const values = noise(2.4)
    const across = (a: number, b: number) =>
      Math.abs(values[a] - values[b]) / statistics(values).deviation
    let edge = 0
    for (let i = 0; i < SIZE; i++) {
      edge += across(i * SIZE, i * SIZE + SIZE - 1)
      edge += across(i, (SIZE - 1) * SIZE + i)
    }

    expect(edge / (2 * SIZE)).toBeLessThan(0.5)
  })

  it('takes its values from the random numbers', () => {
    expect(noise(1.6)).toEqual(noise(1.6))
    expect(noise(1.6, 2)).not.toEqual(noise(1.6))
  })
})
