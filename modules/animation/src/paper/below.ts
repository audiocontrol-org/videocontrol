import { SPACE_WIDTH } from '../space'
import type { Point, Shape } from './types'

/** The height of an edge at a place. */
export type Edge = (x: number) => number

/** The edge starts and ends outside of the picture, so no side shows. */
const LEFT = -40
const RIGHT = SPACE_WIDTH + 40
const STEP = 8
/** Under the lower end of a picture, also of one twice as high as wide. */
const BOTTOM = 2 * SPACE_WIDTH

/** A sheet that covers everything below an edge, such as land or water. */
export function below(edge: Edge): Shape {
  const poly: Point[] = []
  for (let x = LEFT; x <= RIGHT; x += STEP) poly.push([x, edge(x)])
  return { poly: [...poly, [RIGHT, BOTTOM], [LEFT, BOTTOM]] }
}
