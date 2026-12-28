/** A printed page, parts of which can turn to leaded glass. */
import { fraction, wholeNumber } from '../check'
import { parseColor } from '../color'
import { borrowing } from '../gl/borrow'
import { createContext } from '../gl/context'
import { createLayered } from '../gl/layered'
import { createNoiseTexture, smoothNoise } from '../gl/noise'
import type { Paint } from '../gl/surface'
import type { Target } from '../gl/targets'
import { createWorkshop } from '../gl/workshop'
import {
  BACKGROUND_SHEET,
  GRAIN_SIZE,
  grainPlace,
  paperGrain,
} from '../paper/grain'
import { seededRandom } from '../random'
import { SPACE_WIDTH } from '../space'
import { createLabels } from './labels'
import {
  BRIGHTEST,
  EDGES,
  GLASS,
  INK,
  NEWSPRINT,
  PICTURE,
  SPREAD,
  TONES,
  VEIL,
} from './shaders'
import type { Area, PictureLook, SheetOfNews } from './types'

/** Panes are found on twice as many pixels, so that their edges are smooth. */
const FINER = 2
/** How far each pass looks for the edge of a pane, in the finer pixels. */
const REACHES = [32, 16, 8, 4, 2, 1]
const NOISE_SIZE = 256
const BLACK_INK = '#1E1F22'

/** Something that is drawn once and can be printed on every picture. */
export interface Engraving {
  readonly target: Target
}

/** A picture is one begin(), and then what is laid on it, from back to front. */
export interface Press {
  /** Starts a picture with a bare sheet of newsprint. */
  begin(sheet: SheetOfNews): void
  /** Prints areas in dots of ink, or shows them as glass, as their panes say. */
  picture(areas: readonly Area[], look: PictureLook): void
  /** Keeps a drawing for print(). Only where it is opaque there is ink. */
  engrave(paint: Paint): Engraving
  print(engraving: Engraving, amount: number): void
  /** Prints a drawing that is made for this picture only. */
  ink(paint: Paint, amount: number, color?: string): void
  /** A color over the page, whole at the height from and gone at to. */
  veil(color: string, amount: number, from: number, to: number): void
  /** The picture so far. Read it again after drawing more. */
  readonly canvas: OffscreenCanvas
}

export function createPress({
  width,
  height,
  seed,
}: {
  width: number
  height: number
  seed: number
}): Press {
  const { canvas, gl } = createContext(width, height, 'The press')
  const scale = width / SPACE_WIDTH
  const space = [SPACE_WIDTH, height / scale] as const
  const workshop = createWorkshop(gl, { width, height, scale })
  const layered = createLayered(workshop)
  const labels = createLabels(gl, space)
  const noise = (n: number, sigma: number) =>
    createNoiseTexture(
      gl,
      NOISE_SIZE,
      smoothNoise(seededRandom(seed, n), NOISE_SIZE, sigma, 1)
    )
  const uneven = noise(1, 22)
  const streaks = noise(2, 5)
  const grained = {
    grain: createNoiseTexture(gl, GRAIN_SIZE, paperGrain(seed, scale)),
    grainSize: [GRAIN_SIZE, GRAIN_SIZE],
    size: [width, height],
  } as const

  let started = false
  function checkStarted() {
    if (!started) throw new Error('Call begin() before printing on the page')
  }

  function inked(mask: Target, amount: number, color = BLACK_INK) {
    checkStarted()
    fraction(amount, 'amount of ink')
    layered.apply(INK, {
      ...grained,
      m: mask,
      colour: parseColor(color),
      amount,
    })
  }

  /** For each finer pixel, the way to the nearest edge of a pane. */
  function edgesOf(drawn: Target): Target {
    let edges = workshop.take(FINER)
    workshop.run(EDGES, edges, { labels: drawn })
    for (const reach of REACHES) {
      const next = workshop.take(FINER)
      workshop.run(SPREAD, next, { a: edges, reach })
      workshop.release(edges)
      edges = next
    }
    return edges
  }

  return {
    begin({ color, light, touch }) {
      wholeNumber(touch, 'touch')
      layered.apply(NEWSPRINT, {
        ...grained,
        uneven,
        colour: parseColor(color),
        light,
        s: scale,
        grainAt: grainPlace(seed, BACKGROUND_SHEET, touch),
      })
      started = true
    },

    picture(areas, { daylight, box, ink, spill, lift }) {
      checkStarted()
      fraction(ink, 'amount of ink')
      if (areas.length === 0) return
      borrowing(workshop.release, (keep) => {
        const drawn = keep(workshop.take(FINER))
        const panes = labels.draw(areas, drawn)
        const boxed = {
          space,
          boxFrom: box ? [box.left, box.top] : [-1, -1],
          boxTo: box ? [box.right, box.bottom] : [space[0] + 1, space[1] + 1],
        } as const
        const edges = keep(edgesOf(drawn))
        const tones = keep(workshop.take(FINER))
        const fine = { ...boxed, labels: drawn, panes, edges, s: scale * FINER }
        workshop.run(TONES, tones, fine)
        const glass = keep(workshop.take(FINER))
        workshop.run(GLASS, glass, {
          ...fine,
          streaks,
          uneven,
          sun: [daylight.x, daylight.y],
          reach: daylight.reach,
          base: daylight.base,
          clouds: daylight.clouds,
        })
        const bright = keep(workshop.take())
        workshop.run(BRIGHTEST, bright, { a: glass })
        const blur = (source: Target, sigma: number) =>
          keep(workshop.blurred(source, (sigma * scale * source.width) / width))
        layered.apply(PICTURE, {
          tones: blur(tones, 0.8),
          glass,
          bright: blur(bright, 15),
          wide: blur(glass, 34),
          near: blur(glass, 5),
          uneven,
          space,
          inkColour: parseColor(BLACK_INK),
          s: scale,
          ink,
          spill,
          lift,
        })
      })
    },

    engrave: (paint) => ({ target: workshop.painted(paint) }),
    print: ({ target }, amount) => inked(target, amount),
    ink(paint, amount, color) {
      borrowing(workshop.release, (keep) =>
        inked(keep(workshop.painted(paint)), amount, color)
      )
    },

    veil(color, amount, from, to) {
      checkStarted()
      fraction(amount, 'amount of a veil')
      const down = (y: number) => y / space[1]
      layered.apply(VEIL, {
        colour: parseColor(color),
        amount,
        from: down(from),
        to: down(to),
      })
    },

    get canvas() {
      checkStarted()
      workshop.show(layered.picture)
      return canvas
    },
  }
}
