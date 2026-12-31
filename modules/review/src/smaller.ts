/** A smaller copy of a version, for those who watch it online. */
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { ifThere, startFfmpeg, writeWhole } from '@videocontrol/command'

/** Hardly to be told from the original, and often less than half as large. */
const VIDEO = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '25']

/**
 * The file to send: `video` itself, or a copy of the same version if the
 * settings want one. It lies beside what was kept, and is made only once.
 */
export async function fileToSend(
  { smaller = false }: { smaller?: boolean },
  {
    folder,
    version,
    video,
  }: { folder: string; version: string; video: string },
  say: (text: string) => void
): Promise<string> {
  if (!smaller) return video
  const copy = join(folder, 'versions', `${version}.smaller.mp4`)
  if ((await ifThere(stat(copy))) !== undefined) return copy
  say(
    `Making a smaller copy of version ${version}. This can take as long as the video`
  )
  await writeWhole(copy, (unfinished) =>
    startFfmpeg([
      ...['-i', video, '-map', '0:v:0', '-map', '0:a?', ...VIDEO],
      // The sound stays as it is, and playing starts before all has arrived
      ...['-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart'],
      unfinished,
    ]).finish()
  )
  return copy
}
