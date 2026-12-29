/** Shapes as triangles, each with the number of the area that it belongs to. */
import earcut from 'earcut'
import { limbEnds, onCircle, type HalfCircle } from '../paper/limb'
import type { Limb, Point, Shape } from '../paper/types'
import type { Area } from './types'

/** Straight pieces may leave the round line by this many output pixels. */
const TOLERANCE = 0.1
const FEWEST_STEPS = 10

/** How many straight pieces make half a circle that looks round. */
function stepsOf(radius: number): number {
  if (radius <= TOLERANCE) return FEWEST_STEPS
  const half = Math.acos(1 - TOLERANCE / radius)
  return Math.max(FEWEST_STEPS, Math.ceil(Math.PI / (2 * half)))
}

/** The outline of a limb, fine enough for this many output pixels per unit. */
export function limbOutline(limb: Limb, scale: number): Point[] {
  const round = (end: HalfCircle) => {
    const steps = stepsOf(end.radius * scale)
    return Array.from({ length: steps + 1 }, (_, i) =>
      onCircle(end, end.from + (i / steps) * Math.PI)
    )
  }
  return limbEnds(limb).flatMap(round)
}

function outlines(shape: Shape, scale: number): (readonly Point[])[] {
  return 'poly' in shape
    ? [shape.poly]
    : shape.limbs.map((limb) => limbOutline(limb, scale))
}

/** x, y and the number of the area for each corner of each triangle. */
export function triangles(areas: readonly Area[], scale: number): Float32Array {
  const corners: number[] = []
  areas.forEach(({ shapes }, area) => {
    for (const outline of shapes.flatMap((shape) => outlines(shape, scale))) {
      for (const at of earcut(outline.flat())) {
        const [x, y] = outline[at]
        corners.push(x, y, area)
      }
    }
  })
  return new Float32Array(corners)
}
