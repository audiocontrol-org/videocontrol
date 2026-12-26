import { describe, expect, it } from 'vitest'
import { layoutBezel } from '@/lib/bezel'

describe('layoutBezel', () => {
  it('fits to height in a wide area and centers', () => {
    expect(layoutBezel(1920, 960, 1)).toEqual({
      x: 640,
      y: 0,
      width: 640,
      height: 960,
      crt: { x: 780, y: 70, size: 360 },
    })
  })

  it('fits to width in a narrow area', () => {
    const l = layoutBezel(320, 960, 1)
    expect([l.width, l.height, l.x, l.y]).toEqual([320, 480, 0, 240])
  })

  it('applies the fill factor', () => {
    expect(layoutBezel(1920, 960, 0.5).height).toBe(480)
  })
})
