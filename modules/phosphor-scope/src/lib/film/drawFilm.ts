import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import type { Layer } from '@/lib/canvas/layer'
import type { FilmParams } from '@/stores/filmStore'
import { drawDust } from './dust'
import type { DustParticle } from './dust'
import { drawFilmGrain } from './grain'
import { drawLightLeak } from './lightLeaks'
import { drawScratches } from './scratches'
import type { Scratch } from './scratches'

/** What the film effects keep from one picture to the next. */
interface FilmState {
  grain: Layer
  grainDrawnAt: number
  vignette: Layer
  scratches: Scratch[]
  dust: DustParticle[]
}

/** The grain is one small tile stretched over the picture, which makes it coarse. */
const GRAIN_TILE = 256
/** About 15 changes per second. */
const GRAIN_INTERVAL_MS = 67
const GRAIN_OPACITY = 0.6

/** Darkens the edges in an ellipse that passes through the corners. */
function drawVignette({ canvas, ctx }: Layer): void {
  const { width, height } = canvas
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.scale(width / 2, height / 2)
  const vignette = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2)
  vignette.addColorStop(0.3, 'rgba(0, 0, 0, 0)')
  vignette.addColorStop(0.7, 'rgba(0, 0, 0, 0.3)')
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.6)')
  ctx.fillStyle = vignette
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

export function createFilmState(): FilmState {
  const grain = createLayer()
  resizeLayer(grain, GRAIN_TILE, GRAIN_TILE)
  return {
    grain,
    grainDrawnAt: -Infinity,
    vignette: createLayer(),
    scratches: [],
    dust: [],
  }
}

/**
 * Draws the film effects over an area that starts at the origin. Flicker and
 * color fade are not here, because they change the picture as a whole.
 */
export function drawFilm(
  ctx: CanvasRenderingContext2D,
  state: FilmState,
  area: { width: number; height: number },
  timestamp: number,
  film: FilmParams
): void {
  const width = Math.round(area.width)
  const height = Math.round(area.height)
  if (resizeLayer(state.vignette, width, height)) drawVignette(state.vignette)

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, width, height)
  ctx.clip()

  if (film.grain > 0) {
    if (timestamp - state.grainDrawnAt >= GRAIN_INTERVAL_MS) {
      drawFilmGrain(state.grain.ctx, GRAIN_TILE, GRAIN_TILE)
      state.grainDrawnAt = timestamp
    }
    ctx.imageSmoothingEnabled = false
    ctx.globalAlpha = film.grain * GRAIN_OPACITY
    ctx.drawImage(state.grain.canvas, 0, 0, width, height)
    ctx.imageSmoothingEnabled = true
  }

  if (film.scratches > 0) {
    ctx.globalAlpha = film.scratches
    state.scratches = drawScratches(
      ctx,
      width,
      height,
      state.scratches,
      film.scratches
    )
  }

  if (film.dust > 0) {
    ctx.globalAlpha = film.dust
    state.dust = drawDust(ctx, width, height, state.dust, film.dust)
  }

  ctx.globalAlpha = 1
  if (film.lightLeaks > 0) {
    drawLightLeak(ctx, width, height, timestamp, film.lightLeaks)
  }

  ctx.drawImage(state.vignette.canvas, 0, 0)
  ctx.restore()
}
