/** Files that ffmpeg makes from a version. */
import { mkdir, stat } from 'node:fs/promises'
import { dirname } from 'node:path'
import { ifThere, startFfmpeg, writeWhole } from '@videocontrol/command'

/**
 * Has ffmpeg make a file as its options say, unless it is there already.
 * Returns whether it was made now.
 */
export async function makeOnce(
  output: string,
  options: readonly string[],
  onStart?: () => void
): Promise<boolean> {
  if ((await ifThere(stat(output))) !== undefined) return false
  onStart?.()
  await mkdir(dirname(output), { recursive: true })
  await writeWhole(output, (unfinished) =>
    startFfmpeg([...options, unfinished]).finish()
  )
  return true
}
