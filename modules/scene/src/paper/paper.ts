/** Lit paper sheets, laid one on another and drawn with WebGL 2. */
import { atLeastZero, wholeAboveZero, wholeNumber } from '../check'
import { parseColor } from '../color'
import { checkLetters } from '../fonts/checkLetters'
import { borrowing } from '../gl/borrow'
import { createContext } from '../gl/context'
import { createLayered } from '../gl/layered'
import { createNoiseTexture } from '../gl/noise'
import type { Target } from '../gl/targets'
import { createWorkshop } from '../gl/workshop'
import {
  checkedLamp,
  checkedLook,
  checkLettering,
  checkShape,
  type CheckedLook,
} from './checks'
import { SPACE_WIDTH } from '../space'
import { GRAIN_SIZE, grainPlace, paperGrain, BACKGROUND_SHEET } from './grain'
import { paintDisc, paintLetters, paintShape } from './paint'
import { ADD_LIGHT, LIT_HOLES, SHEET, BACKGROUND, WITHOUT } from './shaders'
import type { Lamp, Letter, LetterLook, Shape, SheetLook } from './types'

/** The values that place the lamp's light in a shader. */
function lampValues({ x, y, reach, power }: Lamp) {
  return { lamp: [x, y], reach, power } as const
}

/**
 * A picture is one begin() and then sheets from back to front. All colors are
 * written #RRGGBB.
 */
export interface Paper {
  /**
   * Starts a picture. Each new value of touch moves the grain of every sheet by
   * up to one pixel, as if hands had touched the paper.
   */
  begin(background: string, lamp: Lamp, touch: number): void
  /** A round sheet with a halo, where the lamp is. */
  glowingDisc(radius: number, color: string): void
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
  wholeAboveZero(width, 'width')
  wholeAboveZero(height, 'height')
  wholeNumber(seed, 'seed')
  const { canvas, gl } = createContext(width, height, 'Paper')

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

  const borrow = <Result>(draw: (keep: (target: Target) => Target) => Result) =>
    borrowing(workshop.release, draw)

  function laySheet(mask: Target, { colour, lift, glow }: CheckedLook): void {
    const picture = present()
    borrow((keep) => {
      const blur = (sigma: number) =>
        keep(workshop.blurred(mask, sigma * scale))
      layered.apply(SHEET, {
        ...grained,
        ...lampValues(picture.lamp),
        m: mask,
        far: blur(8 * lift),
        near: blur(2.2),
        soft: blur(1.1),
        wide: glow > 0 ? blur(17) : mask,
        colour,
        grainAt: grainPlace(seed, ++picture.sheets, picture.touch),
        lift,
        glow,
      })
    })
  }

  return {
    begin(background, lamp, touch) {
      wholeNumber(touch, 'touch')
      const light = checkedLamp(lamp)
      layered.apply(BACKGROUND, {
        ...grained,
        ...lampValues(light),
        colour: parseColor(background),
        tint: light.tint,
        grainAt: grainPlace(seed, BACKGROUND_SHEET, touch),
      })
      started = { lamp: light, touch, sheets: BACKGROUND_SHEET }
    },

    glowingDisc(radius, color) {
      const { lamp } = present()
      atLeastZero(radius, 'disc radius')
      const look = checkedLook({ color, lift: 0.2, glow: 0 })
      borrow((keep) => {
        const disc = keep(
          workshop.painted((pen) => paintDisc(pen, lamp.x, lamp.y, radius))
        )
        const halo = keep(workshop.blurred(disc, radius * 0.5 * scale))
        layered.apply(ADD_LIGHT, {
          m: halo,
          colour: lamp.tint,
          k: lamp.power,
          red: 0,
        })
        laySheet(disc, look)
      })
    },

    sheet(shape, look) {
      present()
      checkShape(shape)
      const checked = checkedLook(look)
      borrow((keep) => {
        const mask = keep(workshop.painted((pen) => paintShape(pen, shape)))
        laySheet(mask, checked)
      })
    },

    letters(shape, look, letters) {
      present()
      checkShape(shape)
      const checked = checkedLook({ color: look.color, lift: 1.7, glow: 0 })
      checkLettering(look, letters)
      for (const { text } of letters) checkLetters(look.font, text)
      borrow((keep) => {
        const sheet = keep(workshop.painted((pen) => paintShape(pen, shape)))
        const cut = keep(
          workshop.painted((pen) => paintLetters(pen, look, letters))
        )
        const holed = keep(workshop.take())
        workshop.run(WITHOUT, holed, { a: sheet, b: cut })
        laySheet(holed, checked)
        layered.apply(LIT_HOLES, {
          sheet,
          cut,
          colour: checked.colour,
          light: look.light,
        })
        // Some of the light spills onto the paper around the letters
        const spill = keep(workshop.blurred(cut, 13 * scale))
        const [red, green, blue] = look.light
        layered.apply(ADD_LIGHT, {
          m: spill,
          colour: [red, green * 0.82, blue * 0.5],
          k: 0.68,
          red: 1,
        })
      })
    },

    get canvas() {
      present()
      workshop.show(layered.picture)
      return canvas
    },
  }
}
