/** Tells whether what stands beside a button is still what somebody saw. */
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { fingerprintOf, ifThere } from '@videocontrol/command'

/** Changes with the value and with what is in the files. */
export async function markOf(
  folder: string,
  value: unknown,
  files: readonly string[]
): Promise<string> {
  const prints = await Promise.all(
    files.map((file) => ifThere(fingerprintOf(join(folder, file))))
  )
  return createHash('sha256')
    .update(JSON.stringify([value, prints]))
    .digest('hex')
}
