/** Shapes as triangles, each with the number of the area that it belongs to. */
import earcut from 'earcut'
import type { Limb, Point, Shape } from '../paper/types'
import type { Area } from './types'

/** Steps of the half circle at each end of a limb. */
const ROUND = 10

/** The outline of a limb: a half circle at each end, joined by straight sides. */
export function limbOutline([ax, ay, bx, by, from, to]: Limb): Point[] {
  const side = Math.atan2(by - ay, bx - ax) + Math.PI / 2
  const end = (x: number, y: number, width: number, start: number) =>
    Array.from({ length: ROUND + 1 }, (_, i): Point => {
      const angle = start + (i / ROUND) * Math.PI
      return [
        x + (width / 2) * Math.cos(angle),
        y + (width / 2) * Math.sin(angle),
      ]
    })
  return [...end(ax, ay, from, side), ...end(bx, by, to, side + Math.PI)]
}

export function outlines(shape: Shape): (readonly Point[])[] {
  return 'poly' in shape ? [shape.poly] : shape.limbs.map(limbOutline)
}

/** x, y and the number of the area for each corner of each triangle. */
export function triangles(areas: readonly Area[]): Float32Array {
  const corners: number[] = []
  areas.forEach(({ shapes }, area) => {
    for (const outline of shapes.flatMap(outlines)) {
      for (const at of earcut(outline.flat())) {
        const [x, y] = outline[at]
        corners.push(x, y, area)
      }
    }
  })
  return new Float32Array(corners)
}
