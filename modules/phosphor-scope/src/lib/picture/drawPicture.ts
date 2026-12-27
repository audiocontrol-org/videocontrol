import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import {
  calculateWeave,
  createFilmState,
  drawFilm,
  getFilmGrade,
} from '@/lib/film'
import { GLASS, GRID, drawFrame, layoutFrame, toPicture } from '@/lib/frame'
import type { FrameLayout, Rect } from '@/lib/frame'
import { createScreenDrawer } from '@/lib/rendering'
import type { Screen } from '@/lib/rendering'
import type { FilmParams, ScopeParams } from '@/stores'
import type { Sound } from './soundSampler'

/** Everything that decides what the picture looks like at one moment. */
export interface PictureInputs {
  /** The sound since the last picture. */
  sounds: Sound[]
  scope: ScopeParams
  film: FilmParams
}

export type PictureDrawer = (
  target: CanvasRenderingContext2D,
  timestamp: number,
  inputs: PictureInputs
) => void

/** The screen covers the glass in whole pixels. The frame lies over its edge. */
function placeScreen(layout: FrameLayout): { area: Rect; screen: Screen } {
  const glass = toPicture(layout, GLASS)
  const grid = toPicture(layout, GRID)
  const x = Math.floor(glass.x)
  const y = Math.floor(glass.y)
  const width = Math.ceil(glass.x + glass.width) - x
  const height = Math.ceil(glass.y + glass.height) - y
  return {
    area: { x, y, width, height },
    screen: {
      width,
      height,
      center: {
        x: grid.x + grid.width / 2 - x,
        y: grid.y + grid.height / 2 - y,
      },
      baseline: grid.y + grid.height - y,
    },
  }
}

/**
 * Returns a function that draws the complete picture and fills the target
 * canvas. This is the only place that puts the picture together. The page and
 * the recording both get it from the picture source, and neither may add
 * anything of its own.
 *
 * Each drawer keeps its own fading trace, scratches and dust. All canvases are
 * created here, so that a missing context is found at the start.
 */
export function createPictureDrawer(photo: CanvasImageSource): PictureDrawer {
  const picture = createLayer()
  const glass = createLayer()
  const frame = createLayer()
  const drawScreen = createScreenDrawer()
  const filmState = createFilmState()

  return (target, timestamp, { sounds, scope, film }) => {
    const { width, height } = target.canvas
    const layout = layoutFrame(width, height)
    const { area, screen } = placeScreen(layout)

    resizeLayer(picture, width, height)
    resizeLayer(glass, area.width, area.height)
    // Scaling the photo is slow, so it is done once for each size
    if (resizeLayer(frame, width, height)) drawFrame(frame.ctx, photo, layout)

    drawScreen(glass.ctx, screen, sounds, scope)

    const { ctx } = picture
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, width, height)

    // Gate weave moves the whole picture
    const weave = calculateWeave(timestamp, film.weave, layout.height)
    ctx.save()
    ctx.translate(weave.x, weave.y)

    ctx.drawImage(glass.canvas, area.x, area.y)
    ctx.drawImage(frame.canvas, 0, 0)
    ctx.translate(layout.x, layout.y)
    drawFilm(ctx, filmState, layout, timestamp, film)
    ctx.restore()

    // Flicker and color fade leave black as it is, so they need only the part
    // of the picture that is not black. Filters are slow.
    const margin = Math.ceil(Math.max(Math.abs(weave.x), Math.abs(weave.y))) + 1
    const left = Math.max(0, Math.floor(layout.x) - margin)
    const top = Math.max(0, Math.floor(layout.y) - margin)
    const w = Math.min(width - left, Math.ceil(layout.width) + 2 * margin + 1)
    const h = Math.min(height - top, Math.ceil(layout.height) + 2 * margin + 1)
    target.save()
    target.fillStyle = '#000000'
    target.fillRect(0, 0, width, height)
    // Without the clip, the filter would still work on the whole canvas
    target.beginPath()
    target.rect(left, top, w, h)
    target.clip()
    target.filter = getFilmGrade(timestamp, film)
    target.drawImage(picture.canvas, left, top, w, h, left, top, w, h)
    target.restore()
  }
}
