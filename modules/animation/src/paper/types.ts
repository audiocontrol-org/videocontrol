/**
 * What a paper picture is made of. Positions and lengths are in a space 1280
 * wide, whatever the output size.
 */
import type { Rgb } from '../color'

export type Point = readonly [x: number, y: number]

/** x and y of both ends, then the width at each. */
export type Limb = readonly [number, number, number, number, number, number]

/** The outline of a sheet: a polygon, or rounded limbs. */
export type Shape = { poly: readonly Point[] } | { limbs: readonly Limb[] }

/** A letter cut out of a sheet, with the light behind it from 0 to 1. */
export interface Letter {
  text: string
  x: number
  y: number
  degrees: number
  light: number
}

/** The light on the background. Power is its strength, tint the color it adds. */
export interface Lamp {
  x: number
  y: number
  reach: number
  power: number
  tint: Rgb
}

/** Colors are written #RRGGBB. */
export interface SheetLook {
  color: string
  /** How far the sheet lies above what is below, which sets its shadow. */
  lift: number
  /** How much the lamp shines through it, 0 for not at all. */
  glow: number
}

export interface LetterLook {
  color: string
  /** The color of a fully lit letter. */
  light: Rgb
  /** The name of a font family that is already loaded. */
  font: string
  size: number
}
