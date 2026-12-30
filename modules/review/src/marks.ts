/** Tells whether what stands beside a button is still what somebody saw. */
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { fingerprintOf, ifThere } from '@videocontrol/command'
import { endingOf } from '@/types'

/**
 * Changes with the value and with what is in the files. Videos are left out:
 * a press names the version that was seen.
 */
export async function markOf(
  folder: string,
  value: unknown,
  files: readonly string[]
): Promise<string> {
  const prints = await Promise.all(
    files
      .filter((file) => endingOf(file) !== 'mp4')
      .map((file) => ifThere(fingerprintOf(join(folder, file))))
  )
  return createHash('sha256')
    .update(JSON.stringify([value, prints]))
    .digest('hex')
}
