/** Runs Git. */
import { execFile } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { readIfThere, writeWhole } from './files'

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

/** Has Git leave files out, and keeps what is in the list already. */
export async function leaveOut(
  folder: string,
  lines: readonly string[]
): Promise<void> {
  const file = join(folder, '.gitignore')
  const before = (await readIfThere(file)) ?? ''
  const there = before.split(/\r?\n/)
  const missing = lines.filter((line) => !there.includes(line))
  if (missing.length === 0) return
  const start = before === '' || before.endsWith('\n') ? before : `${before}\n`
  await writeWhole(file, (unfinished) =>
    writeFile(unfinished, `${start}${missing.join('\n')}\n`)
  )
}
