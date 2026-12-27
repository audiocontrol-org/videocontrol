import { spawnSync } from 'node:child_process'

// Shared by the tests of several modules, which have separate installs, so
// this file may import only what Node provides.

const MAX_OUTPUT_BYTES = 256 * 1024 * 1024

/** Runs ffmpeg or ffprobe and returns what it writes to standard output. */
export function runMediaTool(
  tool: 'ffmpeg' | 'ffprobe',
  args: string[]
): Buffer {
  const result = spawnSync(tool, ['-v', 'error', ...args], {
    maxBuffer: MAX_OUTPUT_BYTES,
  })
  if (result.error) {
    const missing = 'code' in result.error && result.error.code === 'ENOENT'
    throw new Error(
      missing
        ? `${tool} is not installed. These tests need ffmpeg and ffprobe to read videos. Install both with "brew install ffmpeg" on macOS or "sudo apt-get install ffmpeg" on Debian and Ubuntu.`
        : `Could not run ${tool}: ${result.error.message}`
    )
  }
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
