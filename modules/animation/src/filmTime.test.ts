import { describe, expect, it } from 'vitest'
import { filmFrameAt } from './filmTime'

describe('filmFrameAt', () => {
  it('counts a time that rounding left a hair early as the picture', () => {
    // The fourth picture is due at 125 ms
    expect(filmFrameAt(125 - 1e-9)).toBe(3)
    expect(filmFrameAt(125 - 0.001)).toBe(2)
  })
})
