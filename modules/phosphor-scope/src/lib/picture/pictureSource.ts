import { FILM_FRAME_RATE, VIDEO_FORMATS } from '@videocontrol/video-core'
import type { VideoFormat } from '@videocontrol/video-core'
import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import { createPictureDrawer } from './drawPicture'
import type { PictureInputs } from './drawPicture'

export interface PictureSource {
  /**
   * Puts the picture for an animation frame on a canvas, which gets the size of
   * the picture. There is a new picture only when the next film frame is due,
   * and each canvas gets each picture once.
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
    shownOn: new WeakSet<CanvasRenderingContext2D>(),
    startedAt: NaN,
    filmFrame: -1,
  })
  let current = start()
  let failed = false

  function restart(): void {
    current = start()
    failed = false
  }

  function draw(timestamp: number): void {
    if (failed) restart()
    if (Number.isNaN(current.startedAt)) current.startedAt = timestamp
    // Counted from the start, so that the rate stays exact however late the
    // animation frames are
    const elapsed = timestamp - current.startedAt
    const filmFrame = Math.floor((elapsed * FILM_FRAME_RATE) / 1000)
    if (filmFrame <= current.filmFrame) return

    const { format, ...inputs } = readInputs()
    const { width, height } = VIDEO_FORMATS[format]
    resizeLayer(current.output, width, height)
    failed = true
    current.drawPicture(current.output.ctx, timestamp, inputs)
    failed = false
    current.filmFrame = filmFrame
    current.shownOn = new WeakSet()
  }

  return {
    drawFrame(target, timestamp) {
      draw(timestamp)
      const { output, shownOn } = current
      if (shownOn.has(target)) return
      resizeLayer(target, output.canvas.width, output.canvas.height)
      target.drawImage(output.canvas, 0, 0)
      shownOn.add(target)
    },
    restart,
  }
}
