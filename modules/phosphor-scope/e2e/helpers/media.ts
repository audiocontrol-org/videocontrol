import { readSize, runMediaTool } from '@/test/media/ffmpeg'
import { SAMPLE_RATE } from '@/test/media/wav'

export {
  countFrames,
  decodeAudio,
  frameTimes,
  lengthOfPictures,
  readSize,
  showEntries,
} from '@/test/media/ffmpeg'

/** 100 ms, which gives frequency bins 10 Hz apart. */
const WINDOW_SAMPLES = SAMPLE_RATE / 10
const BIN_HZ = SAMPLE_RATE / WINDOW_SAMPLES
const COLOR_THRESHOLD = 40
/** A channel above this is a trace, not the dark screen or its glow. */
const LIT_THRESHOLD = 100

/** Part of a frame, in pixels. */
export interface Region {
  x: number
  y: number
  width: number
  height: number
}

export interface Frame {
  width: number
  height: number
  /** Three bytes per pixel. */
  rgb: Buffer
}

/** The average level: a full-scale sine has 0.707, silence has 0. */
export function rmsLevel(samples: Float32Array): number {
  let total = 0
  for (const value of samples) total += value * value
  return samples.length === 0 ? 0 : Math.sqrt(total / samples.length)
}

export function audioSeconds(samples: Float32Array): number {
  return samples.length / SAMPLE_RATE
}

/**
 * The share of the energy within 10 Hz of a frequency, from 0 to 1. The
 * frequency must be a multiple of 10 Hz. Silence has a share of 0.
 */
export function toneShare(samples: Float32Array, hz: number): number {
  if (hz % BIN_HZ !== 0) {
    throw new Error(`toneShare needs a multiple of ${BIN_HZ} Hz, not ${hz}`)
  }
  if (samples.length < WINDOW_SAMPLES) {
    throw new Error(`toneShare needs at least ${WINDOW_SAMPLES} samples`)
  }

  let total = 0
  let near = 0
  for (
    let start = 0;
    start + WINDOW_SAMPLES <= samples.length;
    start += WINDOW_SAMPLES
  ) {
    const window = samples.subarray(start, start + WINDOW_SAMPLES)
    for (const value of window) total += value * value

    for (const binHz of [hz - BIN_HZ, hz, hz + BIN_HZ]) {
      let re = 0
      let im = 0
      for (let i = 0; i < WINDOW_SAMPLES; i++) {
        const angle = (2 * Math.PI * binHz * i) / SAMPLE_RATE
        re += window[i] * Math.cos(angle)
        im += window[i] * Math.sin(angle)
      }
      // Doubled, because a real signal has the same energy at -binHz
      near += (2 * (re * re + im * im)) / WINDOW_SAMPLES
    }
  }

  return total === 0 ? 0 : near / total
}

/**
 * Decodes a number of frames in a row, from the first one at or after a time.
 * Throws if there are fewer. An image has one frame, at 0.
 */
export function decodeFrames(
  file: string,
  atSeconds: number,
  count: number
): Frame[] {
  const { width, height } = readSize(file)
  // Seeking after -i decodes from the start, as the file has no index
  const rgb = runMediaTool('ffmpeg', [
    '-i',
    file,
    '-ss',
    String(atSeconds),
    '-frames:v',
    String(count),
    '-fps_mode',
    'passthrough',
    '-pix_fmt',
    'rgb24',
    '-f',
    'rawvideo',
    '-',
  ])
  const size = width * height * 3
  if (rgb.length === 0 || rgb.length !== count * size) {
    throw new Error(
      `Not ${count} complete frames at ${atSeconds} s in ${file}: got ${rgb.length} bytes for ${width}x${height}`
    )
  }
  return Array.from({ length: count }, (_value, i) => ({
    width,
    height,
    rgb: rgb.subarray(i * size, (i + 1) * size),
  }))
}

/** Decodes the first frame at or after a time. */
export function decodeFrame(file: string, atSeconds: number): Frame {
  return decodeFrames(file, atSeconds, 1)[0]
}

/** Calls back with the offset of each pixel in a region. */
function forEachPixel(
  frame: Frame,
  region: Region,
  visit: (offset: number) => void
): void {
  const left = Math.round(region.x)
  const top = Math.round(region.y)
  const right = Math.round(region.x + region.width)
  const bottom = Math.round(region.y + region.height)
  if (
    left < 0 ||
    top < 0 ||
    right > frame.width ||
    bottom > frame.height ||
    left >= right ||
    top >= bottom
  ) {
    throw new Error(
      `The region ${JSON.stringify(region)} is empty or outside the ${frame.width}x${frame.height} frame`
    )
  }
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) visit((y * frame.width + x) * 3)
  }
}

/** The share of a region's pixels that are lit by a trace. */
export function litShare(frame: Frame, region: Region): number {
  let lit = 0
  let total = 0
  const { rgb } = frame
  forEachPixel(frame, region, (i) => {
    total++
    if (Math.max(rgb[i], rgb[i + 1], rgb[i + 2]) > LIT_THRESHOLD) lit++
  })
  return lit / total
}

/** A region's mean level per channel, and how much its brightness varies. */
export function regionStats(
  frame: Frame,
  region: Region
): { mean: number[]; deviation: number } {
  const sums = [0, 0, 0]
  const levels: number[] = []
  forEachPixel(frame, region, (i) => {
    const pixel = [frame.rgb[i], frame.rgb[i + 1], frame.rgb[i + 2]]
    pixel.forEach((value, channel) => (sums[channel] += value))
    levels.push((pixel[0] + pixel[1] + pixel[2]) / 3)
  })
  const mean = sums.map((sum) => sum / levels.length)
  const middle = (mean[0] + mean[1] + mean[2]) / 3
  const variance =
    levels.reduce((sum, level) => sum + (level - middle) ** 2, 0) /
    levels.length
  return { mean, deviation: Math.sqrt(variance) }
}

function requireSameSize(a: Frame, b: Frame): void {
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(
      `Cannot compare a ${a.width}x${a.height} frame with a ${b.width}x${b.height} one`
    )
  }
}

/** The mean of frames of the same size, which evens out what is random. */
export function averageFrame(frames: Frame[]): Frame {
  const [first, ...others] = frames
  if (!first) throw new Error('There are no frames to average')
  for (const other of others) requireSameSize(first, other)
  const rgb = Buffer.alloc(first.rgb.length)
  for (let i = 0; i < rgb.length; i++) {
    let sum = 0
    for (const frame of frames) sum += frame.rgb[i]
    rgb[i] = Math.round(sum / frames.length)
  }
  return { ...first, rgb }
}

/** What the first frame adds to the second one, with no change as 128. */
export function difference(a: Frame, b: Frame): Frame {
  requireSameSize(a, b)
  const rgb = Buffer.alloc(a.rgb.length)
  for (let i = 0; i < rgb.length; i++) {
    rgb[i] = Math.max(0, Math.min(255, 128 + a.rgb[i] - b.rgb[i]))
  }
  return { ...a, rgb }
}

/**
 * Splits two pictures into square blocks, and returns the largest difference
 * between the mean levels of a channel in the same block.
 */
export function largestBlockDifference(
  a: Frame,
  b: Frame,
  blockSize: number
): number {
  let largest = 0
  for (let y = 0; y < a.height; y += blockSize) {
    for (let x = 0; x < a.width; x += blockSize) {
      const block = { x, y, width: blockSize, height: blockSize }
      const other = regionStats(b, block).mean
      regionStats(a, block).mean.forEach((level, channel) => {
        largest = Math.max(largest, Math.abs(level - other[channel]))
      })
    }
  }
  return largest
}

/**
 * Compares the mean level of each column, or row, of pixels in a region, and
 * returns the largest difference. Across an edge, this finds a small shift or
 * blur that larger areas even out.
 */
export function largestLineDifference(
  a: Frame,
  b: Frame,
  region: Region,
  lines: 'columns' | 'rows'
): number {
  let largest = 0
  const count = lines === 'columns' ? region.width : region.height
  for (let i = 0; i < count; i++) {
    const line =
      lines === 'columns'
        ? { ...region, x: region.x + i, width: 1 }
        : { ...region, y: region.y + i, height: 1 }
    const [levelA, levelB] = [a, b].map(
      (frame) => regionStats(frame, line).mean[1]
    )
    largest = Math.max(largest, Math.abs(levelA - levelB))
  }
  return largest
}

/** The share of pixels where any channel differs by more than 40. */
export function frameDifference(a: Frame, b: Frame): number {
  requireSameSize(a, b)
  let changed = 0
  for (let i = 0; i < a.rgb.length; i += 3) {
    if (
      Math.abs(a.rgb[i] - b.rgb[i]) > COLOR_THRESHOLD ||
      Math.abs(a.rgb[i + 1] - b.rgb[i + 1]) > COLOR_THRESHOLD ||
      Math.abs(a.rgb[i + 2] - b.rgb[i + 2]) > COLOR_THRESHOLD
    ) {
      changed++
    }
  }
  return changed / (a.width * a.height)
}
