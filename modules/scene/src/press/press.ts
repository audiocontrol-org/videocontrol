/** A printed page, parts of which can turn to leaded glass. */
import { atLeastZero, fraction } from '../check'
import { parseColor } from '../color'
import { borrowing } from '../gl/borrow'
import { createNoiseTexture, smoothNoise } from '../gl/noise'
import type { Paint } from '../gl/surface'
import type { Target } from '../gl/targets'
import { createGround, type MaterialSize } from '../paper/ground'
import { seededRandom } from '../random'
import { SPACE_WIDTH } from '../space'
import { checkAreas, checkPictureLook, checkSpan } from './checks'
import { createLabels } from './labels'
import { reachesFor } from './reaches'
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
const NOISE_SIZE = 256
const BLACK_INK = '#1E1F22'

/** Something that is drawn once and can be printed on every picture. */
export interface Engraving {
  readonly material: 'press'
}

/** A picture is one begin(), and then what is laid on it, from back to front. */
export interface Press {
  /** Starts a picture with a bare sheet of newsprint. */
  begin(sheet: SheetOfNews): void
  /** Prints areas in dots of ink, or shows them as glass, as their panes say. */
  picture(areas: readonly Area[], look: PictureLook): void
  /**
   * Keeps a drawing for print(). Only where it is opaque there is ink. Do this
   * once, in create(): each engraving takes memory for good.
   */
  engrave(paint: Paint): Engraving
  print(engraving: Engraving, amount: number): void
  /** Prints a drawing that is made for this picture only. */
  ink(paint: Paint, amount: number, color?: string): void
  /** A color over the page: whole down to one height, and gone at a lower one. */
  veil(color: string, amount: number, from: number, to: number): void
  /** The picture so far. Read it again after drawing more. */
  readonly canvas: OffscreenCanvas
}

export function createPress(size: MaterialSize): Press {
  const ground = createGround<undefined>(size, 'The press')
  const { gl, scale, workshop, layered, grained, present } = ground
  const space = [SPACE_WIDTH, size.height / scale] as const
  const labels = createLabels(gl, space, scale)
  const reaches = reachesFor(scale * FINER)
  const engraved = new WeakMap<Engraving, Target>()
  const noise = (n: number, sigma: number) =>
    createNoiseTexture(
      gl,
      NOISE_SIZE,
      smoothNoise(seededRandom(size.seed, n), NOISE_SIZE, sigma, 1)
    )
  const uneven = noise(1, 22)
  const streaks = noise(2, 5)

  function inked(mask: Target, amount: number, color = BLACK_INK) {
    present()
    fraction(amount, 'amount of ink')
    layered.apply(INK, {
      ...grained,
      grainAt: [0, 0],
      m: mask,
      colour: parseColor(color),
      amount,
    })
  }

  /** For each finer pixel, the way to the nearest edge of a pane. */
  function edgesOf(drawn: Target): Target {
    let edges = workshop.take(FINER)
    workshop.run(EDGES, edges, { labels: drawn })
    for (const reach of reaches) {
      const next = workshop.take(FINER)
      workshop.run(SPREAD, next, { a: edges, reach })
      workshop.release(edges)
      edges = next
    }
    return edges
  }

  return {
    begin({ color, light, touch }) {
      atLeastZero(light, 'light on the page')
      const values = { uneven, colour: parseColor(color), light }
      ground.begin(NEWSPRINT, touch, values, undefined)
    },

    picture(areas, look) {
      present()
      checkPictureLook(look)
      checkAreas(areas)
      if (areas.length === 0) return
      const { daylight, box, ink, spill, lift } = look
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
          keep(
            workshop.blurred(
              source,
              (sigma * scale * source.width) / size.width
            )
          )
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

    engrave(paint) {
      if (ground.used) {
        throw new Error('Engrave before the first picture, and use ink() later')
      }
      const engraving: Engraving = { material: 'press' }
      engraved.set(engraving, workshop.painted(paint))
      return engraving
    },
    print(engraving, amount) {
      const target = engraved.get(engraving)
      if (!target) throw new Error('This engraving belongs to another press')
      inked(target, amount)
    },
    ink(paint, amount, color) {
      borrowing(workshop.release, (keep) =>
        inked(keep(workshop.painted(paint)), amount, color)
      )
    },

    veil(color, amount, from, to) {
      present()
      fraction(amount, 'amount of a veil')
      checkSpan(from, to, 'heights of a veil')
      const down = (y: number) => y / space[1]
      layered.apply(VEIL, {
        colour: parseColor(color),
        amount,
        from: down(from),
        to: down(to),
      })
    },

    get canvas() {
      return ground.canvas
    },
  }
}
