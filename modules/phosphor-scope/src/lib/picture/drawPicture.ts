import { createLayer, projector, resizeLayer } from '@videocontrol/scene'
import type { Moment, ProjectorSettings } from '@videocontrol/scene'
import { GLASS, GRID, drawFrame, layoutFrame, toPicture } from '@/lib/frame'
import type { FrameLayout, Rect } from '@/lib/frame'
import { createScreenDrawer } from '@/lib/rendering'
import type { Screen } from '@/lib/rendering'
import type { ScopeParams } from '@/stores'
import type { Sound } from './soundSampler'

/** Everything that decides what the picture looks like at one moment. */
export interface PictureInputs {
  /** The sound since the last picture. */
  sounds: Sound[]
  scope: ScopeParams
  film: ProjectorSettings
}

export type PictureDrawer = (
  target: CanvasRenderingContext2D,
  moment: Moment,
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
 * Each drawer keeps its own fading trace, and has its own seed for the random
 * effects. All canvases are created here, so that a missing context is found at
 * the start.
 */
export function createPictureDrawer(photo: CanvasImageSource): PictureDrawer {
  const seed = Math.floor(Math.random() * 2 ** 32)
  const picture = createLayer()
  const glass = createLayer()
  const frame = createLayer()
  const drawScreen = createScreenDrawer(seed)
  const applyFilm = projector.create(seed)

  return (target, moment, { sounds, scope, film }) => {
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
    ctx.drawImage(glass.canvas, area.x, area.y)
    ctx.drawImage(frame.canvas, 0, 0)

    applyFilm(target, picture.canvas, layout, moment, film)
  }
}
