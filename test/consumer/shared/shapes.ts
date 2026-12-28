/** A module beside the folder of the scene, as several scenes would share it. */
import { SPACE_WIDTH, type Limb, type Shape } from '@videocontrol/scene'

export const strip = (y: number): Shape => ({
  poly: [
    [-10, y],
    [SPACE_WIDTH + 10, y],
    [SPACE_WIDTH + 10, y + 120],
    [-10, y + 120],
  ],
})

export const dot = (x: number, y: number, wide: number): Limb => [
  x,
  y,
  x,
  y,
  wide,
  wide,
]
