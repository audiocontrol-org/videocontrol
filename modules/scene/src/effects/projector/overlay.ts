import { createLayer, resizeLayer, type Layer } from '../../canvas/layer'
import { createSpeckleDrawer } from '../../canvas/speckle'
import { seededRandom } from '../../random'
import type { Moment } from '../effect'
import { createFilmContents } from './contents'
import { drawDust } from './dust'
import { drawLightLeak } from './lightLeaks'
import { drawScratches } from './scratches'
import type { ProjectorSettings } from './settings'
import { STREAM } from './streams'

/** In pixels. Every format is about as large, so it looks the same in all. */
const GRAIN_SIZE = 1.7
/** Levels of brightness either way at an intensity of 1. */
const GRAIN_LEVELS = 100

/** Darkens the edges in an ellipse that passes through the corners. */
function drawVignette({ canvas, ctx }: Layer): void {
  const { width, height } = canvas
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.scale(width / 2, height / 2)
  const vignette = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2)
  vignette.addColorStop(0.3, 'rgba(0, 0, 0, 0)')
  vignette.addColorStop(0.7, 'rgba(0, 0, 0, 0.12)')
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.4)')
  ctx.fillStyle = vignette
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

/**
 * Returns a function that draws what lies over the film on an area that starts
 * at the origin. Flicker and color fade are not here, because they change the
 * picture as a whole.
 */
export function createOverlay(seed: number) {
  const drawGrain = createSpeckleDrawer(GRAIN_SIZE)
  const vignette = createLayer()
  const contents = createFilmContents(seed)

  return (
    ctx: CanvasRenderingContext2D,
    area: { width: number; height: number },
    { frame, time }: Moment,
    film: ProjectorSettings
  ): void => {
    const width = Math.round(area.width)
    const height = Math.round(area.height)
    if (resizeLayer(vignette, width, height)) drawVignette(vignette)

    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, width, height)
    ctx.clip()

    if (film.grain > 0) {
      const random = seededRandom(seed, STREAM.grain, frame)
      drawGrain(ctx, { width, height }, film.grain * GRAIN_LEVELS, random)
    }

    if (film.scratches > 0) {
      ctx.globalAlpha = film.scratches
      const scratches = contents.scratchesAt(frame, film.scratches)
      drawScratches(ctx, width, height, scratches)
    }

    if (film.dust > 0) {
      ctx.globalAlpha = film.dust
      const twitch = seededRandom(seed, STREAM.jitter, frame)
      const dust = contents.dustAt(frame, film.dust)
      drawDust(ctx, width, height, dust, twitch)
    }

    ctx.globalAlpha = 1
    if (film.lightLeaks > 0) {
      drawLightLeak(ctx, width, height, time * 1000, film.lightLeaks)
    }

    ctx.drawImage(vignette.canvas, 0, 0)
    ctx.restore()
  }
}
