/** Files that are written as a whole, and known by their contents. */
import { createHash } from 'node:crypto'
import { createReadStream, rmSync } from 'node:fs'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'

/** Whether it is an error of the system with this code, such as "ENOENT". */
export const hasCode = (error: unknown, code: string): boolean =>
  error instanceof Error && 'code' in error && error.code === code

/** The result, or nothing if there is no such file. */
export async function ifThere<Result>(
  looking: Promise<Result>
): Promise<Result | undefined> {
  try {
    return await looking
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return undefined
    throw error
  }
}

/** The text of a file, or nothing if there is no such file. */
export const readIfThere = (file: string): Promise<string | undefined> =>
  ifThere(readFile(file, 'utf8'))

/** Where a file is until it is finished, such as "video.unfinished-123.mp4". */
function unfinishedPath(output: string, id: number): string {
  const extension = extname(output)
  const name = basename(output, extension)
  return join(dirname(output), `${name}.unfinished-${id}${extension}`)
}

/**
 * Has a file written beside the output, and gives it the name of the output
 * when it is finished. Until then an earlier file stays as it is, and after an
 * error or a stop nothing is left. Returns what the writing returns.
 */
export async function writeWhole<Result>(
  output: string,
  write: (unfinished: string) => Promise<Result>,
  stop?: AbortSignal
): Promise<Result> {
  const unfinished = unfinishedPath(output, process.pid)
  const remove = () => rmSync(unfinished, { force: true })
  process.once('exit', remove)
  try {
    const result = await write(unfinished)
    stop?.throwIfAborted()
    await rename(unfinished, output)
    return result
  } finally {
    remove()
    process.off('exit', remove)
  }
}

/** The SHA-256 of a file. Reads it in pieces: a video can be very large. */
export async function fingerprintOf(file: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

/** Writes a value as a JSON file, as a whole. */
export const writeJson = (file: string, value: unknown): Promise<void> =>
  writeWhole(file, (unfinished) =>
    writeFile(unfinished, `${JSON.stringify(value, undefined, 2)}\n`)
  )
