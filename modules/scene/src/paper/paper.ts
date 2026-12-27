/** Lit paper sheets, laid one on another and drawn with WebGL 2. */
import { parseColor } from '../color'
import { createLayered } from '../gl/layered'
import { createNoiseTexture } from '../gl/noise'
import type { Target } from '../gl/targets'
import { createWorkshop } from '../gl/workshop'
import { GRAIN_SIZE, grainPlace, paperGrain, SKY_SHEET } from './grain'
import { paintDisc, paintLetters, paintShape } from './paint'
import { ADD_LIGHT, LIT_HOLES, SHEET, SKY, WITHOUT } from './shaders'
import type { Lamp, Letter, LetterLook, Shape, SheetLook } from './types'

/** The width of the space in which positions are given. */
const SPACE_WIDTH = 1280

/**
 * A picture is one begin() and then sheets from back to front. All colors are
 * written #RRGGBB.
 */
export interface Paper {
  /**
   * Starts a picture. Each new value of touch moves the grain of every sheet by
   * up to one pixel, as if hands had touched the paper.
   */
  begin(sky: string, lamp: Lamp, touch: number): void
  /** A round sheet with a halo, where the lamp is. */
  moon(radius: number, color: string): void
  sheet(shape: Shape, look: SheetLook): void
  /** A sheet with letters cut out of it, with light behind them. */
  letters(shape: Shape, look: LetterLook, letters: readonly Letter[]): void
  /** The picture so far. Read it again after drawing more. */
  readonly canvas: OffscreenCanvas
}

export function createPaper({
  width,
  height,
  seed,
}: {
  width: number
  height: number
  seed: number
}): Paper {
  for (const side of [width, height]) {
    if (!Number.isInteger(side) || side <= 0) {
      throw new Error(`Paper needs a size in whole pixels, not ${side}`)
    }
  }
  const canvas = new OffscreenCanvas(width, height)
  const gl = canvas.getContext('webgl2', {
    preserveDrawingBuffer: true,
    antialias: false,
  })
  if (!gl) throw new Error('Paper needs WebGL 2, which is not available here')

  const scale = width / SPACE_WIDTH
  const workshop = createWorkshop(gl, { width, height, scale })
  const layered = createLayered(workshop)
  const grain = createNoiseTexture(gl, GRAIN_SIZE, paperGrain(seed, scale))
  /** What every shader that shows grain needs. */
  const grained = {
    grain,
    grainSize: [GRAIN_SIZE, GRAIN_SIZE],
    size: [width, height],
    s: scale,
  } as const

  let started: { lamp: Lamp; touch: number; sheets: number } | undefined
  function present() {
    if (!started) throw new Error('Call begin() before drawing on the paper')
    return started
  }

  function laySheet(mask: Target, { color, lift, glow }: SheetLook): void {
    const picture = present()
    const { lamp, touch } = picture
    const blur = (sigma: number) => workshop.blurred(mask, sigma * scale)
    const far = blur(8 * lift)
    const near = blur(2.2)
    const soft = blur(1.1)
    const wide = glow > 0 ? blur(17) : null
    layered.apply(SHEET, {
      ...grained,
      m: mask,
      far,
      near,
      soft,
      wide: wide ?? mask,
      colour: parseColor(color),
      grainAt: grainPlace(seed, ++picture.sheets, touch),
      lift,
      glow,
      reach: lamp.reach,
      power: lamp.power,
      lamp: [lamp.x, lamp.y],
    })
    workshop.release(far, near, soft, ...(wide ? [wide] : []))
  }

  return {
    begin(sky, lamp, touch) {
      layered.apply(SKY, {
        ...grained,
        colour: parseColor(sky),
        tint: lamp.tint,
        grainAt: grainPlace(seed, SKY_SHEET, touch),
        lamp: [lamp.x, lamp.y],
        reach: lamp.reach,
        power: lamp.power,
      })
      started = { lamp, touch, sheets: SKY_SHEET }
    },

    moon(radius, color) {
      const { lamp } = present()
      const disc = workshop.painted((pen) =>
        paintDisc(pen, lamp.x, lamp.y, radius)
      )
      const halo = workshop.blurred(disc, radius * 0.5 * scale)
      layered.apply(ADD_LIGHT, {
        m: halo,
        colour: lamp.tint,
        k: lamp.power,
        red: 0,
      })
      laySheet(disc, { color, lift: 0.2, glow: 0 })
      workshop.release(disc, halo)
    },

    sheet(shape, look) {
      present()
      const mask = workshop.painted((pen) => paintShape(pen, shape))
      laySheet(mask, look)
      workshop.release(mask)
    },

    letters(shape, look, letters) {
      present()
      const sheet = workshop.painted((pen) => paintShape(pen, shape))
      const cut = workshop.painted((pen) => paintLetters(pen, look, letters))
      const holed = workshop.take()
      workshop.run(WITHOUT, holed, { a: sheet, b: cut })
      laySheet(holed, { color: look.color, lift: 1.7, glow: 0 })
      layered.apply(LIT_HOLES, {
        sheet,
        cut,
        colour: parseColor(look.color),
        light: look.light,
      })
      // Some of the light spills onto the paper around the letters
      const spill = workshop.blurred(cut, 13 * scale)
      const [red, green, blue] = look.light
      layered.apply(ADD_LIGHT, {
        m: spill,
        colour: [red, green * 0.82, blue * 0.5],
        k: 0.68,
        red: 1,
      })
      workshop.release(sheet, cut, holed, spill)
    },

    get canvas() {
      present()
      workshop.show(layered.picture)
      return canvas
    },
  }
}
