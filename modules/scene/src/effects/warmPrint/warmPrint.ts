/**
 * The film effects of the mockup, as if the picture were an old warm print. It
 * changes 12 times per second.
 */
import { atLeastZero } from '../../check'
import { borrowing } from '../../gl/borrow'
import { ontoArea, wholePixels } from '../area'
import { checkMoment, ontoTarget, type Effect, type Rect } from '../effect'
import { createBench, keepOne, type Bench } from './bench'
import { paintPrint } from './paintPrint'
import { GRAIN_SIZE, pictureNumber, printAt } from './print'
import { FILM } from './shader'

export interface WarmPrintSettings {
  /** 0 leaves the picture as it is. */
  strength: number
}

/** Puts the print of one picture on the bench's canvas. */
function develop(
  { workshop, grain, scale }: Bench,
  source: HTMLCanvasElement,
  crop: Rect,
  seed: number,
  n: number,
  strength: number
): void {
  const size = [crop.width, crop.height] as const
  const print = printAt(
    seed,
    n,
    strength,
    crop.width / scale,
    crop.height / scale
  )
  borrowing(workshop.release, (keep) => {
    const img = keep(
      workshop.painted((pen) => {
        pen.setTransform(1, 0, 0, 1, 0, 0)
        pen.drawImage(source, -crop.x, -crop.y)
      })
    )
    const dirt = keep(workshop.painted((pen) => paintPrint(pen, print)))
    const out = keep(workshop.take())
    const { grainAt, flick, weave, leakX, leakY } = print
    workshop.run(FILM, out, {
      img,
      dirt,
      grain,
      grainSize: [GRAIN_SIZE, GRAIN_SIZE],
      size,
      k: strength,
      s: scale,
      grainAt,
      flick,
      weave,
      leakX,
      leakY,
    })
    workshop.show(out)
  })
}

export const warmPrint: Effect<WarmPrintSettings> = {
  name: 'warmPrint',
  defaults: { strength: 0.55 },
  create(seed) {
    // Made at the first picture that needs it, for its size
    const benchFor = keepOne((width, height) =>
      createBench(seed, width, height)
    )

    return (target, picture, area, moment, { strength }) => {
      checkMoment(moment)
      atLeastZero(strength, 'strength')
      if (strength === 0) {
        ontoTarget(target, picture, () => target.drawImage(picture, 0, 0))
        return
      }
      const crop = wholePixels(area, picture)
      const ready = benchFor(crop)
      const n = pictureNumber(moment.time)
      develop(ready, picture, crop, seed, n, strength)
      ontoArea(target, picture, area, () =>
        target.drawImage(ready.canvas, crop.x, crop.y)
      )
    }
  },
}
