import { expect, it } from 'vitest'
import { fillNoise } from './noise'

/** The largest change, and the share of the pixels that change. */
function measure(amount: number): { largest: number; share: number } {
  const pixels = new Uint8ClampedArray(40_000)
  fillNoise(pixels, amount)
  // Their alpha is the change over black or white
  const changes = Array.from(pixels).filter((_value, i) => i % 4 === 3)
  return {
    largest: Math.max(...changes),
    share: changes.filter((change) => change > 0).length / changes.length,
  }
}

it('has an effect that grows from the first step of the slider', () => {
  const steps = [0.005, 0.01, 0.015, 0.02].map((amount) => measure(amount))

  expect(steps[0].share).toBeGreaterThan(0.05)
  for (let i = 1; i < steps.length; i++) {
    expect(steps[i].share).toBeGreaterThan(steps[i - 1].share)
  }
})

it('stays faint at the default', () => {
  expect(measure(0.02).largest).toBeLessThanOrEqual(3)
})
