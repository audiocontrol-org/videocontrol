/** A module beside the folder of the animation, as several animations would share it. */
import { SPACE_WIDTH, type Shape } from '@videocontrol/animation'

export const strip = (y: number): Shape => ({
  poly: [
    [-10, y],
    [SPACE_WIDTH + 10, y],
    [SPACE_WIDTH + 10, y + 120],
    [-10, y + 120],
  ],
})
