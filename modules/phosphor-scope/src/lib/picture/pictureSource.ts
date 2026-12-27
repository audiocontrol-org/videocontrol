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
  const output = createLayer()
  let drawPicture = createPictureDrawer()
  let drawnAt: number | null = null

  return {
    drawFrame(target, timestamp) {
      if (timestamp !== drawnAt) {
        const { format, ...inputs } = readInputs()
        const { width, height } = VIDEO_FORMATS[format]
        resizeLayer(output, width, height)
        drawPicture(output.ctx, timestamp, inputs)
        drawnAt = timestamp
      }
      const { canvas } = output
      resizeLayer(target, canvas.width, canvas.height)
      target.drawImage(canvas, 0, 0)
    },
    restart() {
      drawPicture = createPictureDrawer()
      drawnAt = null
    },
  }
}
