/** A module beside the folder of the scene, as several scenes would share it. */
import { SPACE_WIDTH, type Shape } from '@videocontrol/scene'

export const strip = (y: number): Shape => ({
  poly: [
    [-10, y],
    [SPACE_WIDTH + 10, y],
    [SPACE_WIDTH + 10, y + 120],
    [-10, y + 120],
  ],
})
