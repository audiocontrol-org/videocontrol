/** Asks Git which files it follows. */
import { git, hasCode } from '@videocontrol/command'
import { errorMessage } from '@videocontrol/video-core'
import type { TrackedIn } from './check'

/** Only then is it certain that Git follows nothing. */
const isWithoutGit = (error: unknown): boolean =>
  hasCode(error, 'ENOENT') ||
  errorMessage(error).includes('not a git repository')

export const trackedIn: TrackedIn = async (folder, paths) => {
  try {
    const files = await git(folder, ['ls-files', '-z', '--', ...paths])
    return files.split('\0').filter((file) => file !== '')
  } catch (error) {
    if (isWithoutGit(error)) return []
    throw new Error(
      `Git cannot say whether it follows private files: ${errorMessage(error)}`
    )
  }
}
