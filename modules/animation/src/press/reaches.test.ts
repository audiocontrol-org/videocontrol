import { expect, it } from 'vitest'
import { reachesFor } from './reaches'

it('reaches across the dark edge of the glass at every size', () => {
  for (const pixelsPerUnit of [0.5, 2, 3, 6, 12]) {
    const reaches = reachesFor(pixelsPerUnit)
    const together = reaches.reduce((sum, reach) => sum + reach, 0)
    expect(together).toBeGreaterThanOrEqual(24 * pixelsPerUnit)
    expect(together).toBeLessThan(2 * 24 * pixelsPerUnit + 1)
  }
})

it('halves each reach down to one pixel', () => {
  expect(reachesFor(2)).toEqual([32, 16, 8, 4, 2, 1])
})
