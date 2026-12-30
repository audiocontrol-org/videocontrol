import { VIDEO_FORMATS } from '@videocontrol/video-core'
import type { AudioAnalysisData, VideoFormat } from '@videocontrol/video-core'
import { createLayer, filmFrameAt, resizeLayer } from '@videocontrol/animation'
import type { Moment } from '@videocontrol/animation'
import { createPictureDrawer } from './drawPicture'
import type { PictureInputs } from './drawPicture'
import { createSoundSampler } from './soundSampler'
import type { Sound } from './soundSampler'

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

/** What the user chooses. */
export type PictureSettings = Omit<PictureInputs, 'sounds'> & {
  format: VideoFormat
}

/**
 * The one source of pictures for the page and the recording. Sharing it, and
 * not only the drawing code, keeps random effects and fading traces the same
 * in both.
 */
export function createPictureSource(
  readSettings: () => PictureSettings,
  readSound: () => AudioAnalysisData | null,
  photo: CanvasImageSource
): PictureSource {
  // The output is new each time too, because a draw that fails halfway can leave
  // any of the canvases clipped or moved
  const createCanvases = () => ({
    output: createLayer(),
    drawPicture: createPictureDrawer(photo),
  })
  const createClock = () => ({ startedAt: NaN, filmFrame: -1 })
  let canvases = createCanvases()
  let clock = createClock()
  let sampler = createSoundSampler(readSound)
  let shownOn = new WeakSet<CanvasRenderingContext2D>()
  let failed = false

  function render(moment: Moment, sounds: Sound[]): void {
    const { format, ...settings } = readSettings()
    const { width, height } = VIDEO_FORMATS[format]
    const { output, drawPicture } = canvases
    resizeLayer(output, width, height)
    drawPicture(output.ctx, moment, { ...settings, sounds })
  }

  function draw(timestamp: number): void {
    // Also between two pictures, so that each shows several traces
    sampler.sample(timestamp)
    if (Number.isNaN(clock.startedAt)) clock.startedAt = timestamp
    // Counted from the start, so that the rate stays exact however late the
    // animation frames are
    const filmFrame = filmFrameAt(timestamp - clock.startedAt)
    if (filmFrame <= clock.filmFrame) return

    const sounds = sampler.take()
    // Numbered from the start too, so that no number comes twice
    const moment = { frame: filmFrame, time: timestamp / 1000 }
    const failedBefore = failed
    failed = true
    render(moment, sounds)
    if (failedBefore) {
      // Drawing works again. New canvases for each failed attempt would pile up.
      canvases = createCanvases()
      render(moment, sounds)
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
      sampler = createSoundSampler(readSound)
      failed = false
    },
  }
}
