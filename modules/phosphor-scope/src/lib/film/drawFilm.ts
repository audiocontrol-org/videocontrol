import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import { drawDust } from './dust'
import type { DustParticle } from './dust'
import { calculateFlicker } from './flicker'
import { drawFilmGrain } from './grain'
import { drawLightLeak } from './lightLeaks'
import { drawScratches } from './scratches'
import type { Scratch } from './scratches'

export interface FilmSettings {
  grain: number
  flicker: number
  scratches: number
  lightLeaks: number
  dust: number
}

/** The part of a canvas that shows the picture. */
export interface PictureArea {
  x: number
  y: number
  width: number
  height: number
}

export type FilmDrawer = (
  target: CanvasRenderingContext2D,
  area: PictureArea,
  timestamp: number,
  film: FilmSettings
) => void

/** The grain is one small tile stretched over the picture, which makes it coarse. */
const GRAIN_TILE = 256
/** About 15 changes per second. */
const GRAIN_INTERVAL_MS = 67
const GRAIN_OPACITY = 0.6

/** Darkens the edges in an ellipse that passes through the corners. */
function drawVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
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

/**
 * Returns a function that draws the film effects over a picture. Each
 * drawer keeps its own scratches and dust.
 */
export function createFilmDrawer(): FilmDrawer {
  const film = createLayer()
  const grain = createLayer()
  const effect = createLayer()
  resizeLayer(grain, GRAIN_TILE, GRAIN_TILE)

  let scratches: Scratch[] = []
  let dust: DustParticle[] = []
  let grainDrawnAt = -Infinity

  return (target, area, timestamp, settings) => {
    const width = Math.round(area.width)
    const height = Math.round(area.height)
    resizeLayer(film, width, height)
    resizeLayer(effect, width, height)

    const { ctx } = film
    ctx.clearRect(0, 0, width, height)

    const addEffect = (opacity: number) => {
      ctx.globalAlpha = opacity
      ctx.drawImage(effect.canvas, 0, 0)
      ctx.globalAlpha = 1
    }

    if (settings.grain > 0) {
      if (timestamp - grainDrawnAt >= GRAIN_INTERVAL_MS) {
        drawFilmGrain(grain.ctx, GRAIN_TILE, GRAIN_TILE)
        grainDrawnAt = timestamp
      }
      ctx.imageSmoothingEnabled = false
      ctx.globalAlpha = settings.grain * GRAIN_OPACITY
      ctx.drawImage(grain.canvas, 0, 0, width, height)
      ctx.globalAlpha = 1
    }

    if (settings.scratches > 0) {
      scratches = drawScratches(
        effect.ctx,
        width,
        height,
        scratches,
        settings.scratches
      )
      addEffect(settings.scratches)
    }

    if (settings.dust > 0) {
      dust = drawDust(effect.ctx, width, height, dust, settings.dust)
      addEffect(settings.dust)
    }

    if (settings.lightLeaks > 0) {
      drawLightLeak(effect.ctx, width, height, timestamp, settings.lightLeaks)
      addEffect(1)
    }

    drawVignette(ctx, width, height)

    target.save()
    target.filter = `brightness(${calculateFlicker(timestamp, settings.flicker)})`
    target.drawImage(film.canvas, area.x, area.y, area.width, area.height)
    target.restore()
  }
}
