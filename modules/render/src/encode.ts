/** Writes pictures to a file with ffmpeg: a video with its sound, or one. */
import { resolve } from 'node:path'
import { checkPicture, stepTime } from '@videocontrol/animation'
import type { FrameSource } from '@/browser'
import { startFfmpeg } from '@videocontrol/command'

interface Pictures {
  source: Pick<FrameSource, 'animation' | 'frame'>
  /** The number of the first picture, and how many there are. */
  first: number
  count: number
  /** Called with the number of pictures that are done, after each. */
  onPicture?(done: number): void
  /** Ends ffmpeg at once, and the work with an error. */
  stop?: AbortSignal
}

export interface EncodeOptions extends Pictures {
  soundFile: string
  output: string
}

/** Turns RGB into the colors that players expect, and says so in the file. */
const VIDEO_FILTERS = [
  'scale=out_color_matrix=bt709:out_range=tv',
  'format=yuv420p',
  'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv',
].join()

/** Draws the pictures and has ffmpeg make a file of them, as its options say. */
async function sendPictures(
  { source, first, count, onPicture, stop }: Pictures,
  options: string[]
): Promise<void> {
  const { animation } = source
  if (!(count > 0)) throw new Error(`Cannot write ${count} pictures`)
  checkPicture(animation, first)
  checkPicture(animation, first + count - 1)
  stop?.throwIfAborted()
  const ffmpeg = startFfmpeg([
    ...['-f', 'rawvideo', '-pixel_format', 'rgba'],
    ...['-video_size', `${animation.width}x${animation.height}`],
    ...['-framerate', String(animation.frameRate), '-i', 'pipe:0'],
    ...options,
  ])
  stop?.addEventListener('abort', ffmpeg.stop)
  try {
    for (let done = 0; done < count; done++) {
      await ffmpeg.write(await source.frame(first + done))
      onPicture?.(done + 1)
    }
    await ffmpeg.finish()
  } catch (error) {
    await ffmpeg.stop()
    throw error
  } finally {
    stop?.removeEventListener('abort', ffmpeg.stop)
  }
}

export function encode(options: EncodeOptions): Promise<void> {
  const { source, soundFile, first, count, output } = options
  const { frameRate } = source.animation
  return sendPictures(options, [
    ...['-ss', String(stepTime(first, frameRate))],
    ...['-t', String(stepTime(count, frameRate))],
    ...['-i', resolve(soundFile), '-map', '0:v:0', '-map', '1:a:0'],
    ...['-vf', VIDEO_FILTERS],
    ...['-c:v', 'libx264', '-crf', '18', '-preset', 'medium'],
    ...['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'],
    resolve(output),
  ])
}

export interface PictureOptions extends Pick<Pictures, 'source' | 'stop'> {
  picture: number
  output: string
}

/** Writes one picture to a PNG file, which keeps every pixel as it is. */
export function writePicture(options: PictureOptions): Promise<void> {
  const { source, stop, picture, output } = options
  return sendPictures({ source, stop, first: picture, count: 1 }, [
    // Without the last option, a "%" in the name would stand for a number
    ...['-c:v', 'png', '-f', 'image2', '-update', '1'],
    resolve(output),
  ])
}
