import type { Limb } from './types'

/** A round piece of paper: a limb whose two ends are in one place. */
export const disc = (x: number, y: number, radius: number): Limb => [
  x,
  y,
  x,
  y,
  2 * radius,
  2 * radius,
]
