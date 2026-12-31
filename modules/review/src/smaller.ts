/** A smaller copy of a version, for those who watch it online. */
import { basename, dirname, join, parse } from 'node:path'
import { fingerprintOf } from '@videocontrol/command'
import { makeOnce } from '@/makeOnce'
import { isScrapFile } from '@/scraps'
import { endingOf } from '@/types'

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
  return smaller
    ? smallerCopy(video, version, `version ${version}`, say)
    : video
}

/** The same for films of the scrapbook, among all files of a review. */
export async function filmsToSend(
  { smaller = false }: { smaller?: boolean },
  files: ReadonlyMap<string, string>,
  say: (text: string) => void
): Promise<ReadonlyMap<string, string>> {
  const all = new Map(files)
  if (!smaller) return all
  for (const [id, path] of files) {
    if (!isScrapFile(id) || endingOf(id) !== 'mp4') continue
    // Another film can get the same name, unlike a version
    const print = (await fingerprintOf(path)).slice(0, 12)
    const name = `${parse(path).name}.${print}`
    all.set(id, await smallerCopy(path, name, basename(path), say))
  }
  return all
}

async function smallerCopy(
  video: string,
  name: string,
  what: string,
  say: (text: string) => void
): Promise<string> {
  const copy = join(dirname(video), `${name}.smaller.mp4`)
  await makeOnce(
    copy,
    [
      ...['-i', video, '-map', '0:v:0', '-map', '0:a?', ...VIDEO],
      // The sound stays as it is, and playing starts before all has arrived
      ...['-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart'],
    ],
    () =>
      say(
        `Making a smaller copy of ${what}. This can take as long as the video`
      )
  )
  return copy
}
