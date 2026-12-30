/** What the materials share: a picture that is begun, and drawn on in layers. */
import { wholeAboveZero, wholeNumber } from '../check'
import { createContext } from '../gl/context'
import { createLayered, type Layered } from '../gl/layered'
import { createNoiseTexture } from '../gl/noise'
import type { Uniforms } from '../gl/pass'
import { createWorkshop, type Workshop } from '../gl/workshop'
import { SPACE_WIDTH } from '../space'
import { BACKGROUND_SHEET, GRAIN_SIZE, grainPlace, paperGrain } from './grain'

export interface MaterialSize {
  width: number
  height: number
  seed: number
}

/** Present is what a material has to know about the picture it is drawing. */
export interface Ground<Present> {
  readonly gl: WebGL2RenderingContext
  /** Output pixels for one unit of the space that is 1280 wide. */
  readonly scale: number
  readonly workshop: Workshop
  readonly layered: Layered
  /** What every shader that shows grain needs, apart from its place. */
  readonly grained: Uniforms
  /** Whether a picture was ever begun. */
  readonly used: boolean
  /** Starts a picture with a bare sheet. */
  begin(
    fragment: string,
    touch: number,
    values: Uniforms,
    present: Present
  ): void
  /** What was given to begin(). Throws if there is no picture yet. */
  present(): Present
  readonly canvas: OffscreenCanvas
}

/** The name says which material it is, for errors. */
export function createGround<Present>(
  { width, height, seed }: MaterialSize,
  name: string
): Ground<Present> {
  wholeAboveZero(width, 'width')
  wholeAboveZero(height, 'height')
  wholeNumber(seed, 'seed')
  const { canvas, gl } = createContext(width, height, name)
  const scale = width / SPACE_WIDTH
  const workshop = createWorkshop(gl, { width, height, scale })
  const layered = createLayered(workshop)
  const grained: Uniforms = {
    grain: createNoiseTexture(gl, GRAIN_SIZE, paperGrain(seed, scale)),
    grainSize: [GRAIN_SIZE, GRAIN_SIZE],
    size: [width, height],
    s: scale,
  }

  let begun: { present: Present } | undefined
  function present() {
    if (!begun) throw new Error(`${name}: call begin() before drawing`)
    return begun.present
  }

  return {
    gl,
    scale,
    workshop,
    layered,
    grained,
    present,
    get used() {
      return begun !== undefined
    },
    begin(fragment, touch, values, start) {
      wholeNumber(touch, 'touch')
      layered.apply(fragment, {
        ...grained,
        ...values,
        grainAt: grainPlace(seed, BACKGROUND_SHEET, touch),
      })
      begun = { present: start }
    },
    get canvas() {
      present()
      workshop.show(layered.picture)
      return canvas
    },
  }
}
