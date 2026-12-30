import { describe, expect, it } from 'vitest'
import { seekTo } from '@/stills'

describe('seekTo', () => {
  const pictures = { first: 1440, count: 48, frameRate: 24 }

  it('is just before the picture that is shown at a time of the song', () => {
    expect(seekTo(61, pictures)).toBeCloseTo(1 - 0.5 / 24)
    expect(seekTo(61.03, pictures)).toBeCloseTo(1 - 0.5 / 24)
    expect(seekTo(61.99, pictures)).toBeCloseTo(47 / 24 - 0.5 / 24)
  })

  it('is not before the video', () => {
    expect(seekTo(60, pictures)).toBe(0)
  })
})
