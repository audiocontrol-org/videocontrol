import { describe, expect, it } from 'vitest'
import type { Limb, Shape } from '../paper/types'
import { limbOutline, triangles } from './outline'
import type { Area } from './types'

const area = (...shapes: Shape[]): Area => ({ shapes, panes: [] })

/** The sum of the triangles of each area. */
function sizes(mesh: Float32Array): number[] {
  const found: number[] = []
  for (let i = 0; i < mesh.length; i += 9) {
    const [ax, ay, at, bx, by, , cx, cy] = mesh.subarray(i, i + 9)
    const size = Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2
    found[at] = (found[at] ?? 0) + size
  }
  return found
}

describe('limbOutline', () => {
  it('goes round both ends, and is as wide as the limb there', () => {
    const outline = limbOutline([0, 0, 100, 0, 20, 40], 1)
    const [xs, ys] = [0, 1].map((i) => outline.map((point) => point[i]))
    expect(Math.min(...xs)).toBeCloseTo(-10)
    expect(Math.max(...xs)).toBeCloseTo(120)
    expect(Math.max(...ys)).toBeCloseTo(20)
    expect(Math.min(...ys)).toBeCloseTo(-20)
  })

  it.each([
    [250, 1],
    [250, 3],
    [40, 1.5],
    [2, 1],
  ])('looks round for a radius of %d at a scale of %d', (radius, scale) => {
    const disc: Limb = [0, 0, 0, 0, 2 * radius, 2 * radius]
    const outline = limbOutline(disc, scale)
    outline.forEach(([x, y], i) => {
      const [nextX, nextY] = outline[(i + 1) % outline.length]
      const middle = Math.hypot((x + nextX) / 2, (y + nextY) / 2)
      expect((radius - middle) * scale).toBeLessThan(0.11)
    })
  })
})

describe('triangles', () => {
  it('cover polygons that bend inwards, and count the areas', () => {
    const corner: Shape = {
      poly: [
        [0, 0],
        [30, 0],
        [30, 10],
        [10, 10],
        [10, 30],
        [0, 30],
      ],
    }
    const square: Shape = {
      poly: [
        [0, 0],
        [0, 10],
        [10, 10],
        [10, 0],
      ],
    }
    const mesh = triangles([area(corner), area(square, square)], 1)
    expect(sizes(mesh)).toEqual([500, 200])
  })

  it('leave out limbs without a size', () => {
    expect(triangles([area({ limbs: [[5, 5, 5, 5, 0, 0]] })], 1)).toHaveLength(
      0
    )
  })
})
