import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { openFrames, type FrameSource } from '@/browser'
import { childrenLike } from '@/e2e/helpers/processes'
import { EXAMPLE } from '@/e2e/helpers/scenes'
import { encode } from '@/encode'
import example, { CLICKS } from '@/examples/crossing/scene'
import {
  countFrames,
  decodeAudio,
  probeVideo,
  readSize,
  runMediaTool,
} from '@/test/media/ffmpeg'
import { SAMPLE_RATE } from '@/test/media/wav'

const SOUND = join(dirname(EXAMPLE), example.files.sound)
const RATE = example.frameRate
/** In seconds. A person would accept a picture, but the sound is exact. */
const TOLERANCE = 0.005
/** Louder than the melody ever is. */
const CLICK_LEVEL = 0.4

let folder: string
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'render video '))
})
afterAll(() => rmSync(folder, { recursive: true, force: true }))

/** When the sound gets loud after at least half a second without a click. */
function clickTimes(file: string): number[] {
  const times: number[] = []
  decodeAudio(file).forEach((level, i) => {
    const time = i / SAMPLE_RATE
    const last = times.at(-1) ?? -1
    if (Math.abs(level) > CLICK_LEVEL && time - last > 0.5) times.push(time)
  })
  return times
}

/**
 * The times of the pictures in which the disc in the corner becomes white. The
 * warm print enlarges the picture a little, which moves the disc outward.
 */
function flashTimes(file: string): number[] {
  const levels = runMediaTool('ffmpeg', [
    ...['-i', file, '-vf', 'format=gray,crop=8:8:1878:44,scale=1:1:flags=area'],
    ...['-fps_mode', 'passthrough', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'],
  ])
  const white = Array.from(levels, (level) => level > 128)
  return white.flatMap((is, n) => (is && !white[n - 1] ? [n / RATE] : []))
}

function expectTogether(file: string, clicks: number[]): void {
  const heard = clickTimes(file)
  const seen = flashTimes(file)
  expect(seen).toEqual(clicks)
  expect(heard).toHaveLength(clicks.length)
  heard.forEach((time, i) => {
    expect(Math.abs(time - seen[i])).toBeLessThan(TOLERANCE)
  })
}

describe('a finished video', () => {
  let source: FrameSource
  beforeAll(async () => {
    source = await openFrames(EXAMPLE)
  })
  afterAll(() => source.close())

  it('has every picture, with each click in the picture of its flash', async () => {
    const output = join(folder, 'whole video.mp4')
    await encode({ source, soundFile: SOUND, first: 0, count: 192, output })
    expect(countFrames(output)).toBe(192)
    expect(readSize(output)).toEqual({ width: 1920, height: 1080 })
    expect(
      probeVideo(
        output,
        'codec_name,pix_fmt,color_range,color_space,color_transfer,color_primaries'
      )
    ).toBe('h264,yuv420p,tv,bt709,bt709,bt709')
    expect(decodeAudio(output).length / SAMPLE_RATE).toBeCloseTo(8, 1)
    expectTogether(output, [...CLICKS])
  })

  it('can be a part of the scene, with its own sound', async () => {
    const output = join(folder, 'part.mp4')
    await encode({ source, soundFile: SOUND, first: 60, count: 24, output })
    expect(countFrames(output)).toBe(24)
    expectTogether(output, [0.5])
  })
})

describe('encode', () => {
  afterEach(() => void vi.unstubAllEnvs())

  const scene = { ...example, width: 640, height: 360 }
  const gray = Buffer.alloc(scene.width * scene.height * 4, 128)
  const run = (
    changes: Partial<Parameters<typeof encode>[0]> = {},
    frame: FrameSource['frame'] = async () => gray
  ) =>
    encode({
      source: { scene, frame },
      soundFile: SOUND,
      first: 0,
      count: 192,
      output: join(folder, 'gray.mp4'),
      ...changes,
    })

  const expectNoFfmpeg = async () =>
    expect(await childrenLike(/ffmpeg/)).toEqual([])

  it('gives the message of ffmpeg when that ends early', async () => {
    const soundFile = join(folder, 'gone.wav')
    await expect(run({ soundFile })).rejects.toThrow(
      /ffmpeg failed.*gone\.wav/s
    )
    await expect(
      run({ output: join(folder, 'no folder/video.mp4') })
    ).rejects.toThrow(/ffmpeg failed.*No such file or directory/s)
  })

  it('stops ffmpeg when a picture cannot be drawn', async () => {
    const frame = async (n: number) => {
      if (n === 3) throw new Error('the boat sank')
      return gray
    }
    await expect(run({}, frame)).rejects.toThrow('the boat sank')
    await expectNoFfmpeg()
  })

  it('says how to install ffmpeg when it is missing', async () => {
    vi.stubEnv('PATH', folder)
    await expect(run()).rejects.toThrow('ffmpeg is not installed')
  })

  it('refuses pictures that the scene does not have', async () => {
    await expect(run({ first: 100 })).rejects.toThrow('no picture 291')
    await expect(run({ count: 0 })).rejects.toThrow('Cannot write 0 pictures')
  })
})
