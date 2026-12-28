import { spawnSync } from 'node:child_process'
import { startError } from '../../shared/startError'
import { SAMPLE_RATE } from './wav'

// Shared by the tests of several modules, which have separate installs, so
// this file and what it imports may use only what Node provides.

const MAX_OUTPUT_BYTES = 256 * 1024 * 1024

/** Runs ffmpeg or ffprobe and returns what it writes to standard output. */
export function runMediaTool(
  tool: 'ffmpeg' | 'ffprobe',
  args: string[]
): Buffer {
  const result = spawnSync(tool, ['-v', 'error', ...args], {
    maxBuffer: MAX_OUTPUT_BYTES,
  })
  if (result.error) throw startError(tool, result.error)
  if (result.status !== 0) {
    throw new Error(
      `${tool} failed with status ${result.status}: ${result.stderr.toString().trim()}`
    )
  }
  return result.stdout
}

/**
 * Has ffprobe show entries of a section, such as "stream=width,height", for one
 * stream, such as "v:0". Values are split by commas.
 */
export function showEntries(
  file: string,
  stream: string,
  sectionEntries: string,
  options: string[] = []
): string {
  return runMediaTool('ffprobe', [
    ...options,
    '-select_streams',
    stream,
    '-show_entries',
    sectionEntries,
    '-of',
    'csv=p=0',
    file,
  ])
    .toString()
    .trim()
}

/** Asks ffprobe about the first video stream. Values are split by commas. */
export function probeVideo(
  file: string,
  entries: string,
  options?: string[]
): string {
  return showEntries(file, 'v:0', `stream=${entries}`, options)
}

function probePositiveIntegers(
  file: string,
  entries: string,
  options?: string[]
): number[] {
  const output = probeVideo(file, entries, options)
  const values = output.split(',').map(Number)
  if (!values.every((value) => Number.isInteger(value) && value > 0)) {
    throw new Error(`ffprobe could not read ${entries} of ${file}: ${output}`)
  }
  return values
}

/** Counts the video frames by decoding them, not by trusting the header. */
export function countFrames(file: string): number {
  return probePositiveIntegers(file, 'nb_read_frames', ['-count_frames'])[0]
}

/** The width and height of the video, in pixels. */
export function readSize(file: string): { width: number; height: number } {
  const [width, height] = probePositiveIntegers(file, 'width,height')
  return { width, height }
}

/** When each video frame is shown, in seconds. */
export function frameTimes(file: string): number[] {
  const times = showEntries(file, 'v:0', 'frame=pts_time')
    .split('\n')
    .map((line) => parseFloat(line))
  if (times.some(Number.isNaN)) {
    throw new Error(`ffprobe could not read the frame times of ${file}`)
  }
  return times
}

/**
 * How long the pictures with these start times last. The last one is shown for
 * the time of a picture too, which its start does not tell.
 */
export function lengthOfPictures(times: number[], frameRate: number): number {
  if (times.length === 0) throw new Error('There are no pictures')
  return times[times.length - 1] - times[0] + 1 / frameRate
}

/** Decodes stereo audio to the average of both channels, at 48 kHz. */
export function decodeAudio(file: string): Float32Array {
  const raw = runMediaTool('ffmpeg', [
    '-i',
    file,
    '-vn',
    // Halved, because '-ac 1' would make equal channels 3 dB louder
    '-af',
    'pan=mono|c0=0.5*c0+0.5*c1',
    '-ar',
    String(SAMPLE_RATE),
    '-f',
    'f32le',
    '-',
  ])
  const samples = new Float32Array(raw.length / 4)
  for (let i = 0; i < samples.length; i++) {
    samples[i] = raw.readFloatLE(i * 4)
  }
  return samples
}
