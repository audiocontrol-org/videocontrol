import { describe, expect, it } from 'vitest'
import { layoutBezel } from '@/lib/bezel'

describe('layoutBezel', () => {
  it('fits to height in a wide area and centers', () => {
    expect(layoutBezel(1920, 960, 1)).toEqual({
      x: 560,
      y: 0,
      width: 800,
      height: 960,
      crt: { x: 680, y: 80, size: 560 },
    })
  })

  it('fits to width in a narrow area', () => {
    const l = layoutBezel(320, 960, 1)
    expect([l.width, l.height, l.x, l.y]).toEqual([320, 384, 0, 288])
  })

  it('applies the fill factor', () => {
    expect(layoutBezel(1920, 960, 0.5).height).toBe(480)
  })
})
