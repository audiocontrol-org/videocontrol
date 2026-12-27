import type { AudioAnalysisData } from '@videocontrol/video-core'
import { drawBezel, layoutBezel } from '@/lib/bezel'
import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import { calculateWeave, createFilmDrawer } from '@/lib/film'
import { createScreenDrawer } from '@/lib/rendering'
import type { FilmParams, ScopeParams } from '@/stores'

/** The share of the picture that the bezel fills. */
export const BEZEL_FILL = 0.95

export type PictureDrawer = (
  target: CanvasRenderingContext2D,
  timestamp: number,
  analysisData: AudioAnalysisData | null,
  scope: ScopeParams,
  film: FilmParams
) => void

/**
 * Returns a function that draws the complete picture and fills the target
 * canvas. This is the only place that puts the picture together: the page and
 * the recording must both use it, and neither may add anything of its own.
 *
 * Each drawer keeps its own fading trace, scratches and dust. All canvases are
 * created here, so that a missing context is found at the start.
 */
export function createPictureDrawer(): PictureDrawer {
  const picture = createLayer()
  const screen = createLayer()
  const bezel = createLayer()
  const drawScreen = createScreenDrawer()
  const drawFilm = createFilmDrawer()

  return (target, timestamp, analysisData, scope, film) => {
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
    drawFilm(ctx, layout, timestamp, film)
    ctx.restore()

    target.save()
    target.filter = film.colorFade > 0 ? `sepia(${film.colorFade})` : 'none'
    target.drawImage(picture.canvas, 0, 0)
    target.restore()
  }
}
