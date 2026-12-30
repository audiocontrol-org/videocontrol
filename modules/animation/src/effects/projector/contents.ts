/** What lies on the film at each picture, apart from how it is drawn. */
import { createDust } from './dust'
import { scratchesAt } from './scratches'

export function createFilmContents(seed: number) {
  return {
    scratchesAt: (frame: number, intensity: number) =>
      scratchesAt(seed, frame, intensity),
    dustAt: createDust(seed),
  }
}
