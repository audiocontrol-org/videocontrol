import { describe, expect, it } from 'vitest'
import { normalWeights } from './normalWeights'

describe('normalWeights', () => {
  it('follows the normal curve to both sides, with its total', () => {
    const { weights, total } = normalWeights(2, 2)

    expect(weights).toEqual(
      [-2, -1, 0, 1, 2].map((at) =>
        expect.closeTo(Math.exp(-(at ** 2) / 8), 12)
      )
    )
    expect(total).toBeCloseTo(
      1 + 2 * Math.exp(-1 / 8) + 2 * Math.exp(-1 / 2),
      12
    )
  })
})
