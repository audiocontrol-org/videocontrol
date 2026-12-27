import { VIDEO_FORMATS } from '@videocontrol/video-core'
import { describe, expect, it } from 'vitest'
import { GLASS, layoutFrame, toPicture } from './geometry'

/** The panel is right of the screen's surround, which ends about here. */
const SURROUND_RIGHT = 1070

/** The case is a little lower on its left. */
const CASE_BOTTOM_RIGHT = 1016

describe('layoutFrame', () => {
  it('shows the whole panel in a wide picture', () => {
    const { source, x, width } = layoutFrame(1920, 1080)

    expect(source.width).toBeGreaterThan(2500)
    // Below the case, the photo shows what is behind it
    expect(source.y + source.height).toBeLessThanOrEqual(CASE_BOTTOM_RIGHT)
    expect(width).toBeGreaterThan(1920 * 0.9)
    expect(x + width).toBeLessThan(1920)
  })

  it.each([
    [1080, 1920],
    [1080, 1350],
    [1080, 1080],
  ])('shows only the screen and its surround in %i x %i', (w, h) => {
    const { source, width } = layoutFrame(w, h)

    expect(source.x + source.width).toBeLessThan(SURROUND_RIGHT)
    expect(source.x + source.width).toBeGreaterThan(GLASS.x + GLASS.width)
    expect(width).toBeGreaterThan(w * 0.9)
  })

  it.each(Object.values(VIDEO_FORMATS))(
    'is centered and not stretched in $name',
    ({ width: w, height: h }) => {
      const { source, x, y, width, height } = layoutFrame(w, h)

      expect(width / source.width).toBeCloseTo(height / source.height, 10)
      expect(Math.abs(x + width / 2 - w / 2)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(y + height / 2 - h / 2)).toBeLessThanOrEqual(0.5)
      expect(Math.min(x, y)).toBeGreaterThan(0)
    }
  )

  it('fits the height of a picture that is wide and low', () => {
    const { y, height } = layoutFrame(4000, 500)
    expect(height).toBeLessThan(500)
    expect(y).toBeGreaterThan(0)
  })
})

it('toPicture finds a part of the photo in the picture', () => {
  const layout = layoutFrame(1080, 1080)
  const { source, x, y, width, height } = layout

  expect(toPicture(layout, source)).toEqual({ x, y, width, height })
  const glass = toPicture(layout, GLASS)
  expect(glass.x).toBeGreaterThan(x)
  expect(glass.width / glass.height).toBeCloseTo(784 / 632, 10)
})
