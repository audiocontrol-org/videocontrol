/** Runs another program to its end. */
import { execFile } from 'node:child_process'
import { hasCode } from './files'

export interface Ran {
  isDone: boolean
  out: string
  err: string
}

interface Running {
  folder: string
  /** What it reads. Without this nothing, as if nobody were there to type. */
  input?: string
  /** In milliseconds. It is ended then. */
  patience: number
  /** What to say if the program is not installed. */
  missing: string
}

export const runToEnd = (
  program: string,
  args: readonly string[],
  { folder, input = '', patience, missing }: Running
): Promise<Ran> =>
  new Promise((done, fail) => {
    const child = execFile(
      program,
      [...args],
      { cwd: folder, maxBuffer: 64 * 1024 * 1024, timeout: patience },
      (error, out, err) =>
        error && hasCode(error, 'ENOENT')
          ? fail(new Error(missing))
          : done({ isDone: !error, out, err })
    )
    // It may end before it has read everything. How it ended says enough
    child.stdin?.on('error', () => undefined)
    child.stdin?.end(input)
  })
