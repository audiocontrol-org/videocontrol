/** The cut paper shapes of the scene. The picture is 720 high. */
import {
  SPACE_WIDTH,
  type Limb,
  type Point,
  type Shape,
} from '@videocontrol/scene'

const LEFT = -40
const RIGHT = SPACE_WIDTH + 40
const BELOW = 780

/** The height of an edge at a place. */
export type Edge = (x: number) => number

/** A sheet that covers everything below an edge. */
export function below(edge: Edge): Shape {
  const poly: Point[] = []
  for (let x = LEFT; x <= RIGHT; x += 8) poly.push([x, edge(x)])
  return { poly: [...poly, [RIGHT, BELOW], [LEFT, BELOW]] }
}

/** Where a small object is, and how far it leans. */
export interface Place {
  x: number
  y: number
  radians: number
}

/** Something that floats at x leans as the water does, though not as much. */
export function afloat(water: Edge, x: number, reach: number): Place {
  const slope = (water(x + reach) - water(x - reach)) / (2 * reach)
  return { x, y: water(x), radians: Math.atan(slope) * 0.8 }
}

function placed({ x, y, radians }: Place, [px, py]: Point): Point {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return [x + px * cos - py * sin, y + px * sin + py * cos]
}

export const placedLimbs = (place: Place, limbs: readonly Limb[]): Shape => ({
  limbs: limbs.map(([ax, ay, bx, by, from, to]): Limb => {
    const [x1, y1] = placed(place, [ax, ay])
    const [x2, y2] = placed(place, [bx, by])
    return [x1, y1, x2, y2, from, to]
  }),
})

/** A disc is a limb without a length. */
export const disc = (x: number, y: number, radius: number): Limb => [
  x,
  y,
  x,
  y,
  2 * radius,
  2 * radius,
]

const HULL_PARTS = 12

/** The bottom of the boat: low in the middle, and thin at both ends. */
function hull(): Limb[] {
  const at = (i: number) => {
    const along = (2 * i) / HULL_PARTS - 1
    return {
      x: 74 * along,
      y: -4 - 17 * along ** 2 - (along > 0 ? 6 * along ** 3 : 0),
      wide: 6 + 17 * (1 - along ** 2),
    }
  }
  return Array.from({ length: HULL_PARTS }, (_value, i): Limb => {
    const a = at(i)
    const b = at(i + 1)
    return [a.x, a.y, b.x, b.y, a.wide, b.wide]
  })
}

/** The boat, which sails to the right. Its origin is on the water. */
export const BOAT: readonly Limb[] = [
  ...hull(),
  // The mast, the boom, and the pole of the lantern
  [8, -4, 8, -150, 6, 3],
  [8, -26, -62, -33, 4, 3],
  [-64, -18, -70, -50, 3, 2],
]

export const LANTERN: readonly Limb[] = [disc(-70, -54, 5.5)]

/** Points on a curve that leaves the straight line toward a third point. */
function curve(from: Point, toward: Point, to: Point): Point[] {
  const mix = (a: number, b: number, c: number, k: number) =>
    a * (1 - k) ** 2 + 2 * b * k * (1 - k) + c * k ** 2
  return Array.from({ length: 13 }, (_value, i): Point => {
    const k = i / 12
    return [
      mix(from[0], toward[0], to[0], k),
      mix(from[1], toward[1], to[1], k),
    ]
  })
}

const MAIN_SAIL: readonly Point[] = [
  ...curve([5, -146], [-34, -92], [-60, -38]),
  ...curve([-60, -38], [-26, -26], [4, -33]),
]
const FORE_SAIL: readonly Point[] = [
  ...curve([12, -138], [36, -76], [70, -32]),
  ...curve([70, -32], [40, -24], [14, -36]),
]

export const placedSails = (place: Place): Shape[] =>
  [MAIN_SAIL, FORE_SAIL].map((sail) => ({
    poly: sail.map((point) => placed(place, point)),
  }))

/** A gull far away. Lift goes from -1 to 1 with the beat of its wings. */
export function gull(x: number, y: number, lift: number): Limb[] {
  const elbow = y - 5 - 3 * lift
  const tip = y + 5 * lift
  return [
    [x, y, x - 9, elbow, 3.6, 3],
    [x - 9, elbow, x - 21, tip, 3, 1],
    [x, y, x + 9, elbow, 3.6, 3],
    [x + 9, elbow, x + 21, tip, 3, 1],
  ]
}

/** A long flat cloud of strips with thin ends. */
export const cloud = (x: number, y: number, length: number): Limb[] => {
  const strip = (
    from: number,
    to: number,
    up: number,
    wide: number
  ): Limb[] => {
    const middle = x + (length * (from + to)) / 2
    return [
      [x + length * from, y - up, middle, y - up, wide * 0.35, wide],
      [middle, y - up, x + length * to, y - up, wide, wide * 0.35],
    ]
  }
  return [
    ...strip(0, 1, 0, 24),
    ...strip(0.2, 0.72, 13, 24),
    ...strip(0.34, 1.2, -12, 17),
  ]
}
