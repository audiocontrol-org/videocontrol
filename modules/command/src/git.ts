/** Runs Git. */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const exec = promisify(execFile)

/** What a command of Git prints. Paths stand for themselves only. */
export async function git(folder: string, args: string[]): Promise<string> {
  const { stdout } = await exec('git', args, {
    cwd: folder,
    env: {
      ...process.env,
      // Else a name such as "[a].png" would stand for others
      GIT_LITERAL_PATHSPECS: '1',
      // So that a message can be recognized in every language
      LC_ALL: 'C',
    },
    maxBuffer: 16 * 1024 * 1024,
  })
  return stdout.trim()
}
