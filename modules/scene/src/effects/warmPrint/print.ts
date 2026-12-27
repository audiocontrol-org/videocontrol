/**
 * What is on the film of one picture, apart from how it is drawn. The numbers
 * are those of the mockup that the owner approved.
 */
import { smoothNoise } from '../../gl/noise'
import { normal, poisson, seededRandom, type Random } from '../../random'
import { STREAM } from './streams'

/** How often the film changes. */
const PICTURES_PER_SECOND = 12
/** A time that is this close to the next picture, in pictures, counts as it. */
const TOLERANCE = 1e-6
/** The side of the square of grain, which repeats. */
export const GRAIN_SIZE = 512

export function pictureNumber(time: number): number {
  return Math.floor(time * PICTURES_PER_SECOND + TOLERANCE)
}

/** The grain of the print around 0, which is finer for a smaller picture. */
export function printGrain(seed: number, scale: number): Float32Array {
  const random = seededRandom(seed, STREAM.grain)
  return smoothNoise(random, GRAIN_SIZE, 0.75 * scale, 1)
}

export type Point = readonly [number, number]

/** An irregular spot. Value is how strong it is, out of 255. */
export interface Speck {
  dark: boolean
  value: number
  points: Point[]
}

/** A scratch that runs up and down, slightly slanted. */
export interface Line {
  value: number
  from: Point
  to: Point
}

export interface Print {
  specks: Speck[]
  /** Dark curly lines, each a row of points. */
  hairs: Point[][]
  /** Light scratches. */
  lines: Line[]
  grainAt: [number, number]
  /** How much brighter, at a strength of 1. */
  flick: number
  /** How far the picture moves, in shares of it. */
  weave: [number, number]
  leakX: number
  leakY: number
}

const times = <T>(count: number, make: () => T): T[] =>
  Array.from({ length: count }, make)

function speck(random: Random, width: number, height: number): Speck {
  const x = random() * width
  const y = random() * height
  const size = 1.2 + random() * 3
  const dark = random() > 0.55
  const value = 130 + random() * 100
  const points = Array.from(
    { length: 6 },
    (_value, j): Point => [
      x + size * (0.5 + 0.7 * random()) * Math.cos(j),
      y + size * (0.5 + 0.7 * random()) * Math.sin(j),
    ]
  )
  return { dark, value, points }
}

function hair(random: Random, width: number, height: number): Point[] {
  let x = random() * width
  let y = random() * height
  let angle = random() * 7
  const bend = (random() - 0.5) * 0.44
  return times(14, (): Point => {
    const point = [x, y] as const
    angle += bend + normal(random) * 0.12
    x += 6 * Math.cos(angle)
    y += 6 * Math.sin(angle)
    return point
  })
}

function line(random: Random, width: number, height: number): Line {
  const x = random() * width
  const first = random() * height
  const second = random() * height
  const value = 70 + random() * 100
  return {
    value,
    from: [x, Math.min(first, second) - height / 2],
    to: [x + normal(random) * 2, Math.max(first, second) + height / 2],
  }
}

/**
 * The film of picture n. Width and height are those of the picture in the space
 * in which the dirt is measured, 1280 wide.
 */
export function printAt(
  seed: number,
  n: number,
  strength: number,
  width: number,
  height: number
): Print {
  const random = seededRandom(seed, STREAM.film, n)
  const some = <T>(
    mean: number,
    make: (r: Random, w: number, h: number) => T
  ) =>
    times(poisson(random, mean * strength), () => make(random, width, height))

  const specks = some(9, speck)
  const hairs = some(0.8, hair)
  const lines = some(1.3, line)
  const grainAt: [number, number] = [
    Math.floor(random() * GRAIN_SIZE),
    Math.floor(random() * GRAIN_SIZE),
  ]
  const flick = normal(random) * 0.022
  const moved = (swing: number, shake: number, size: number) =>
    ((swing + normal(random) * shake) * strength * 1.6) / size
  return {
    specks,
    hairs,
    lines,
    grainAt,
    flick,
    weave: [
      moved(Math.sin(n * 0.9) * 1.2, 0.6, width),
      moved(Math.sin(n * 0.53 + 1) * 1.6, 0.8, height),
    ],
    leakX: 1.02 + 0.05 * Math.sin(n * 0.2),
    leakY: 0.35 + 0.1 * Math.sin(n * 0.13),
  }
}
