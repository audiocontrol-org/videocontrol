/** A picture that is built up by one pass after another. */
import type { Uniforms } from './pass'
import type { Target } from './targets'
import type { Workshop } from './workshop'

export interface Layered {
  /** The picture so far. It changes with each pass. */
  readonly picture: Target
  /** Draws the next picture. The shader gets the present one as img. */
  apply(fragment: string, values: Uniforms): void
}

export function createLayered(workshop: Workshop): Layered {
  let picture = workshop.take()
  return {
    get picture() {
      return picture
    },
    apply(fragment, values) {
      const next = workshop.take()
      workshop.run(fragment, next, { img: picture, ...values })
      workshop.release(picture)
      picture = next
    },
  }
}
