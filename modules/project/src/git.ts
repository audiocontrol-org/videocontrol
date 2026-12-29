/** Asks Git which files it follows. */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { TrackedIn } from '@/check'

export const trackedIn: TrackedIn = async (folder, paths) => {
  const args = ['ls-files', '-z', '--', ...paths]
  // Fails outside of Git, where nothing is followed
  const { stdout } = await promisify(execFile)('git', args, {
    cwd: folder,
  }).catch(() => ({ stdout: '' }))
  return stdout.split('\0').filter((file) => file !== '')
}
