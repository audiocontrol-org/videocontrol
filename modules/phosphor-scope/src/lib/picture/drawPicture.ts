import type { AudioAnalysisData } from '@videocontrol/video-core'
import { drawBezel, layoutBezel } from '@/lib/bezel'
import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import {
  calculateWeave,
  createFilmState,
  drawFilm,
  getFilmGrade,
} from '@/lib/film'
import { createScreenDrawer } from '@/lib/rendering'
import type { FilmParams, ScopeParams } from '@/stores'

/** The share of the picture that the bezel fills. */
export const BEZEL_FILL = 0.95

/** Everything that decides what the picture looks like at one moment. */
export interface PictureInputs {
  /** Null while nothing plays. */
  analysisData: AudioAnalysisData | null
  scope: ScopeParams
  film: FilmParams
}

export type PictureDrawer = (
  target: CanvasRenderingContext2D,
  timestamp: number,
  inputs: PictureInputs
) => void

/**
 * Returns a function that draws the complete picture and fills the target
 * canvas. This is the only place that puts the picture together. The page and
 * the recording both get it from the picture source, and neither may add
 * anything of its own.
 *
 * Each drawer keeps its own fading trace, scratches and dust. All canvases are
 * created here, so that a missing context is found at the start.
 */
export function createPictureDrawer(): PictureDrawer {
  const picture = createLayer()
  const screen = createLayer()
  const bezel = createLayer()
  const drawScreen = createScreenDrawer()
  const filmState = createFilmState()

  return (target, timestamp, { analysisData, scope, film }) => {
    const { width, height } = target.canvas
    const layout = layoutBezel(width, height, BEZEL_FILL)
    const { x: crtX, y: crtY } = layout.crt
    const crtSize = Math.ceil(layout.crt.size)

    resizeLayer(picture, width, height)
    resizeLayer(screen, crtSize, crtSize)
    if (resizeLayer(bezel, width, height)) drawBezel(bezel.ctx, layout)

    drawScreen(screen.ctx, crtSize, analysisData, scope)

    const { ctx } = picture
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, width, height)

    // Gate weave moves the whole picture
    const weave = calculateWeave(timestamp, film.weave, layout.height)
    ctx.save()
    ctx.translate(weave.x, weave.y)

    // The screen is circular, with the bezel over its edge
    ctx.save()
    ctx.beginPath()
    ctx.arc(crtX + crtSize / 2, crtY + crtSize / 2, crtSize / 2, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(screen.canvas, crtX, crtY, crtSize, crtSize)
    ctx.restore()

    ctx.drawImage(bezel.canvas, 0, 0)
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
