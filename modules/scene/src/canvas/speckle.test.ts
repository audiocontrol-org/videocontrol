import { expect, it } from 'vitest'
import { seededRandom } from '../random'
import { fillSpeckle } from './speckle'

/** The largest change, and the share of the pixels that change. */
function measure(levels: number): { largest: number; share: number } {
  const pixels = new Uint8ClampedArray(40_000)
  fillSpeckle(pixels, levels, seededRandom(1))
  // Their alpha is the change over black or white
  const changes = Array.from(pixels).filter((_value, i) => i % 4 === 3)
  return {
    largest: Math.max(...changes),
    share: changes.filter((change) => change > 0).length / changes.length,
  }
}

it('has an effect that grows from the first step of the slider', () => {
  const steps = [0.6, 1.25, 1.9, 2.5].map((levels) => measure(levels))

  expect(steps[0].share).toBeGreaterThan(0.05)
  for (let i = 1; i < steps.length; i++) {
    expect(steps[i].share).toBeGreaterThan(steps[i - 1].share)
  }
})

it('stays within the levels', () => {
  expect(measure(2.5).largest).toBeLessThanOrEqual(3)
})
