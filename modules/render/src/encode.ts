/** Writes pictures and their sound to a video file with ffmpeg. */
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { checkPicture, stepTime } from '@videocontrol/scene'
import type { FrameSource } from '@/browser'
import { startError } from '@/shared/startError'

export interface EncodeOptions {
  source: Pick<FrameSource, 'scene' | 'frame'>
  soundFile: string
  /** The number of the first picture, and how many there are. */
  first: number
  count: number
  output: string
}

/** Turns RGB into the colors that players expect, and says so in the file. */
const VIDEO_FILTERS = [
  'scale=out_color_matrix=bt709:out_range=tv',
  'format=yuv420p',
  'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv',
].join()

function ffmpegArgs({
  source: { scene },
  soundFile,
  first,
  count,
  output,
}: EncodeOptions): string[] {
  const { width, height, frameRate } = scene
  return [
    ...['-v', 'error', '-y'],
    ...['-f', 'rawvideo', '-pixel_format', 'rgba'],
    ...['-video_size', `${width}x${height}`],
    ...['-framerate', String(frameRate), '-i', 'pipe:0'],
    ...['-ss', String(stepTime(first, frameRate))],
    ...['-t', String(stepTime(count, frameRate))],
    ...['-i', resolve(soundFile), '-map', '0:v:0', '-map', '1:a:0'],
    ...['-vf', VIDEO_FILTERS],
    ...['-c:v', 'libx264', '-crf', '18', '-preset', 'medium'],
    ...['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'],
    resolve(output),
  ]
}

interface Ffmpeg {
  /** Resolves when ffmpeg has taken the bytes. */
  write(bytes: Buffer): Promise<void>
  /** Ends the input and waits for the file. */
  finish(): Promise<void>
  stop(): Promise<void>
}

function startFfmpeg(args: string[]): Ffmpeg {
  const child = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] })
  const messages: Buffer[] = []
  child.stderr.on('data', (data: Buffer) => messages.push(data))
  const ended = new Promise<void>((done, fail) => {
    child.on('error', (error) => fail(startError('ffmpeg', error)))
    child.on('close', (status, signal) => {
      if (status === 0) return done()
      const message = Buffer.concat(messages).toString().trim()
      fail(new Error(`ffmpeg failed (${signal ?? status}): ${message}`))
    })
  })
  // Whoever waits for the end gets the error. Until then it is not unhandled
  ended.catch(() => undefined)
  // A failed write is only a sign that ffmpeg has ended, which says why
  child.stdin.on('error', () => undefined)

  return {
    async write(bytes) {
      const taken = await new Promise<boolean>((done) =>
        child.stdin.write(bytes, (error) => done(!error))
      )
      if (taken) return
      await ended
      throw new Error('ffmpeg ended before it had all pictures')
    },
    finish() {
      child.stdin.end()
      return ended
    },
    async stop() {
      child.kill('SIGKILL')
      await ended.catch(() => undefined)
    },
  }
}

export async function encode(options: EncodeOptions): Promise<void> {
  const { source, first, count } = options
  if (!(count > 0)) throw new Error(`Cannot write ${count} pictures`)
  checkPicture(source.scene, first)
  checkPicture(source.scene, first + count - 1)
  const ffmpeg = startFfmpeg(ffmpegArgs(options))
  try {
    for (let n = first; n < first + count; n++) {
      await ffmpeg.write(await source.frame(n))
    }
    await ffmpeg.finish()
  } catch (error) {
    await ffmpeg.stop()
    throw error
  }
}
