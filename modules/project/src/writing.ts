/** Lets only one session at a time write to a folder. */
import { rmSync } from 'node:fs'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ifThere } from '@videocontrol/command'

const isError = (error: unknown, code: string): boolean =>
  error instanceof Error && 'code' in error && error.code === code

function isRunning(id: number): boolean {
  try {
    process.kill(id, 0)
    return true
  } catch (error) {
    // Any other error means that it runs, for somebody else
    return !isError(error, 'ESRCH')
  }
}

/** Makes the file that says who writes. Returns whether it was free. */
async function take(file: string): Promise<boolean> {
  try {
    await writeFile(file, String(process.pid), { flag: 'wx' })
    return true
  } catch (error) {
    if (isError(error, 'EEXIST')) return false
    throw error
  }
}

/** Does the work while a file in the folder keeps other sessions out. */
export async function whileWriting<Result>(
  agreements: string,
  say: (text: string) => void,
  work: () => Promise<Result>
): Promise<Result> {
  const file = join(agreements, '.writing')
  if (!(await take(file))) {
    const id = Number(await ifThere(readFile(file, 'utf8')))
    if (!Number.isInteger(id) || id <= 0 || isRunning(id)) {
      throw new Error(
        `Another session writes to ${agreements} right now. Try again. If none does, delete ${file}`
      )
    }
    say(`An earlier command broke off here. Going on\n`)
    await rm(file, { force: true })
    if (!(await take(file))) {
      throw new Error(`Another session was faster in ${agreements}. Try again`)
    }
  }
  const remove = () => rmSync(file, { force: true })
  process.once('exit', remove)
  try {
    return await work()
  } finally {
    remove()
    process.off('exit', remove)
  }
}
