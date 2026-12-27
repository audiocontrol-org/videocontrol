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
  // The output is new each time too, because a draw that fails halfway can leave
  // any of the canvases clipped or moved
  const createCanvases = () => ({
    output: createLayer(),
    drawPicture: createPictureDrawer(),
  })
  const createClock = () => ({ startedAt: NaN, filmFrame: -1 })
  let canvases = createCanvases()
  let clock = createClock()
  let shownOn = new WeakSet<CanvasRenderingContext2D>()
  let failed = false

  function render(timestamp: number): void {
    const { format, ...inputs } = readInputs()
    const { width, height } = VIDEO_FORMATS[format]
    const { output, drawPicture } = canvases
    resizeLayer(output, width, height)
    drawPicture(output.ctx, timestamp, inputs)
  }

  function draw(timestamp: number): void {
    if (Number.isNaN(clock.startedAt)) clock.startedAt = timestamp
    // Counted from the start, so that the rate stays exact however late the
    // animation frames are
    const elapsed = timestamp - clock.startedAt
    const filmFrame = Math.floor((elapsed * FILM_FRAME_RATE) / 1000)
    if (filmFrame <= clock.filmFrame) return

    const failedBefore = failed
    failed = true
    render(timestamp)
    if (failedBefore) {
      // Drawing works again. New canvases for each failed attempt would pile up.
      canvases = createCanvases()
      render(timestamp)
    }
    failed = false
    clock.filmFrame = filmFrame
    shownOn = new WeakSet()
  }

  return {
    drawFrame(target, timestamp) {
      draw(timestamp)
      if (shownOn.has(target)) return
      const { canvas } = canvases.output
      resizeLayer(target, canvas.width, canvas.height)
      target.drawImage(canvas, 0, 0)
      shownOn.add(target)
    },
    restart() {
      canvases = createCanvases()
      clock = createClock()
      failed = false
    },
  }
}
