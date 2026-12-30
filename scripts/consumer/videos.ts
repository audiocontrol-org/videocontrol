/** What the test project's animation needs, and what its videos have to be. */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { clickTimes } from '@/test/media/clicks'
import {
  countFrames,
  decodeAudio,
  frameTimes,
  lengthOfPictures,
  readSize,
  runMediaTool,
} from '@/test/media/ffmpeg'
import { encodeWav, SAMPLE_RATE } from '@/test/media/wav'

/** A sound that lasts 3 s and clicks once, and an image that is red. */
export const CLICK_AT = 1.5
const SOUND_SECONDS = 3

/** Makes the files of the animation that this repository does not hold. */
export function makeMedia(animationFolder: string): void {
  writeFileSync(
    join(animationFolder, 'sound.wav'),
    encodeWav(SOUND_SECONDS, (frame) => {
      const time = frame / SAMPLE_RATE
      const tone = 0.1 * Math.sin(2 * Math.PI * 220 * time)
      return tone + (Math.abs(time - CLICK_AT) < 0.002 ? 0.8 : 0)
    })
  )
  runMediaTool('ffmpeg', [
    ...['-f', 'lavfi', '-i', 'color=0xc02818:size=8x8'],
    ...['-frames:v', '1', join(animationFolder, 'red.png')],
  ])
}

export interface ExpectedVideo {
  width: number
  height: number
  frameRate: number
  seconds: number
}

/** Checks the length, the size and the sound of a video. */
export function checkVideo(file: string, expected: ExpectedVideo): string[] {
  const violations: string[] = []
  function same(what: string, found: string, wanted: string): void {
    if (found !== wanted) {
      violations.push(`${file} has ${what} ${found}, not ${wanted}`)
    }
  }
  const { width, height, frameRate, seconds } = expected
  const size = readSize(file)
  same('the size', `${size.width}x${size.height}`, `${width}x${height}`)
  same('the pictures', `${countFrames(file)}`, `${seconds * frameRate}`)
  const times = frameTimes(file)
  same('its first picture at', `${times[0]}`, '0')
  const pictures = lengthOfPictures(times, frameRate)
  same('a length in seconds of', pictures.toFixed(2), seconds.toFixed(2))

  const sound = decodeAudio(file)
  const length = sound.length / SAMPLE_RATE
  // The encoder works in blocks of 1024 samples
  if (Math.abs(length - seconds) > 0.05) {
    violations.push(`${file} has ${length} s of sound, not ${seconds} s`)
  }
  if (!sound.some((level) => Math.abs(level) > 0.02)) {
    violations.push(`${file} is silent`)
  }
  return violations
}

/** Checks that a video clicks once, at this time. */
export function checkClick(file: string, at: number): string[] {
  const clicks = clickTimes(file)
  const right = clicks.length === 1 && Math.abs(clicks[0] - at) < 0.01
  return right
    ? []
    : [`${file} clicks at [${clicks.join(', ')}] s, not once at ${at} s`]
}

/** The average red, green and blue of a picture, each from 0 to 255. */
const averageColor = (file: string, picture: number): number[] => [
  ...runMediaTool('ffmpeg', [
    ...['-i', file, '-frames:v', '1'],
    ...['-vf', `select=eq(n\\,${picture}),scale=1:1:flags=area`],
    ...['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
  ]),
]

/**
 * Checks that a video has the red that its animation takes from an image, and that
 * it is still fading in: an effect that does nothing leaves it equally bright.
 */
export function checkRedFade(file: string, pictures: number): string[] {
  const violations: string[] = []
  const first = averageColor(file, 0)
  const last = averageColor(file, pictures - 1)
  const [red, green, blue] = last
  if (!(red > 2 * green && red > 2 * blue)) {
    violations.push(
      `${file} does not end with the red of its image, but with ${last.join(', ')}`
    )
  }
  // The fade lets 1/3 of the light through at first, and almost 2/3 at last
  if (!(first[0] < 0.75 * red)) {
    violations.push(
      `${file} does not fade in: its red goes from ${first[0]} to ${red}`
    )
  }
  return violations
}
