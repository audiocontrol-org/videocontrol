/** A smaller copy of a version, for those who watch it online. */
import { dirname, join } from 'node:path'
import { makeOnce } from '@/makeOnce'

/** Hardly to be told from the original, and often less than half as large. */
const VIDEO = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '25']

/**
 * The file to send: `video` itself, or a copy of the same version if the
 * settings want one. It lies beside what was kept, and is made only once.
 */
export async function fileToSend(
  { smaller = false }: { smaller?: boolean },
  { version, video }: { version: string; video: string },
  say: (text: string) => void
): Promise<string> {
  if (!smaller) return video
  const copy = join(dirname(video), `${version}.smaller.mp4`)
  await makeOnce(
    copy,
    [
      ...['-i', video, '-map', '0:v:0', '-map', '0:a?', ...VIDEO],
      // The sound stays as it is, and playing starts before all has arrived
      ...['-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart'],
    ],
    () =>
      say(
        `Making a smaller copy of version ${version}. This can take as long as the video`
      )
  )
  return copy
}
