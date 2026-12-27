// For the render module and for test/media, which modules with separate installs
// use. So it imports nothing.

/** What to tell a person when ffmpeg or ffprobe could not be started. */
export function startError(
  tool: 'ffmpeg' | 'ffprobe',
  error: Error & { code?: unknown }
): Error {
  return new Error(
    error.code === 'ENOENT'
      ? `${tool} is not installed. It comes with ffmpeg: install that with "brew install ffmpeg" on macOS or "sudo apt-get install ffmpeg" on Debian and Ubuntu.`
      : `Could not run ${tool}: ${error.message}`
  )
}
