import { VIDEO_FORMATS } from '@videocontrol/video-core'
import type { VideoFormat } from '@videocontrol/video-core'
import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import { createPictureDrawer } from './drawPicture'
import type { PictureInputs } from './drawPicture'

export interface PictureSource {
  /**
   * Puts the picture for an animation frame on a canvas, which gets the size of
   * the picture. Every canvas in the same frame gets the same picture.
   */
  drawFrame(target: CanvasRenderingContext2D, timestamp: number): void
  /** Makes the next picture start with nothing left over from earlier ones. */
  restart(): void
}

/**
 * The one source of pictures for the page and the recording. Sharing it, and
 * not only the drawing code, keeps random effects and fading traces the same
 * in both.
 */
export function createPictureSource(
  readInputs: () => PictureInputs & { format: VideoFormat }
): PictureSource {
  // The output is new for each start too, because a draw that fails halfway can
  // leave any of the canvases clipped or moved
  const start = () => ({
    output: createLayer(),
    drawPicture: createPictureDrawer(),
    drawnAt: NaN,
  })
  let current = start()
  let failed = false

  function restart(): void {
    current = start()
    failed = false
  }

  function draw(timestamp: number): void {
    if (failed) restart()
    const { output, drawPicture, drawnAt } = current
    if (timestamp === drawnAt) return

    const { format, ...inputs } = readInputs()
    const { width, height } = VIDEO_FORMATS[format]
    resizeLayer(output, width, height)
    failed = true
    drawPicture(output.ctx, timestamp, inputs)
    failed = false
    current.drawnAt = timestamp
  }

  return {
    drawFrame(target, timestamp) {
      draw(timestamp)
      const { canvas } = current.output
      resizeLayer(target, canvas.width, canvas.height)
      target.drawImage(canvas, 0, 0)
    },
    restart,
  }
}
