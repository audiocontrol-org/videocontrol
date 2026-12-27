import { describe, expect, it } from 'vitest'
import { heardAt, type OutputClock } from '@/page/player'

const clock = (changes: Partial<OutputClock> = {}): OutputClock => ({
  currentTime: 10,
  outputLatency: 0.2,
  getOutputTimestamp: () => ({ contextTime: 9.8, performanceTime: 5000 }),
  ...changes,
})

describe('heardAt', () => {
  it('takes what leaves the speakers, not what the page has prepared', () => {
    expect(heardAt(clock(), 5000)).toBeCloseTo(9.8, 9)
  })

  it('moves on between two reports of the browser', () => {
    expect(heardAt(clock(), 5050)).toBeCloseTo(9.85, 9)
  })

  it('is never past what was prepared, as in a sound that has stopped', () => {
    expect(heardAt(clock(), 99_000)).toBe(10)
  })

  it('uses the delay when there is no report', () => {
    const getOutputTimestamp = () => ({ contextTime: 0, performanceTime: 0 })
    expect(heardAt(clock({ getOutputTimestamp }), 5000)).toBeCloseTo(9.8, 9)
  })
})
