/** Writes a file as a whole or not at all. */
import { rmSync } from 'node:fs'
import { access, constants, rename, stat } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve } from 'node:path'
import type { SceneFiles } from '@videocontrol/scene'
import { listedPaths, sceneFilePath } from '@/files'

/** What is at a path, or nothing. Other problems than that are errors. */
async function look(path: string) {
  try {
    return await stat(path, { bigint: true })
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return undefined
    }
    throw error
  }
}

/** Finds the place for a new file, before the work for it begins. */
export async function checkOutput(
  out: string,
  extension: string
): Promise<string> {
  const output = resolve(out)
  if (extname(output).toLowerCase() !== extension) {
    throw new Error(`The name after --out must end in ${extension}: ${out}`)
  }
  const folder = dirname(output)
  if (!(await look(folder))?.isDirectory()) {
    throw new Error(`There is no folder ${folder} to write to`)
  }
  if ((await look(output))?.isDirectory()) {
    throw new Error(`${output} is a folder, not a file to write`)
  }
  try {
    await access(folder, constants.W_OK)
  } catch {
    throw new Error(`The folder ${folder} cannot be written to`)
  }
  return output
}

/** Throws if the output would replace a file that the scene is made of. */
export async function refuseOwnFiles(
  output: string,
  sceneFile: string,
  files: SceneFiles
): Promise<void> {
  const there = await look(output)
  if (!there) return
  const own = listedPaths(files).map((path) => sceneFilePath(sceneFile, path))
  for (const path of [resolve(sceneFile), ...own]) {
    // Not by the names, which can differ for the same file
    const file = await look(path)
    if (file?.ino === there.ino && file.dev === there.dev) {
      throw new Error(`${output} is a file of the scene. Choose another name`)
    }
  }
}

/** Where a file is until it is finished, such as "video.unfinished-123.mp4". */
export function unfinishedPath(output: string, id: number): string {
  const extension = extname(output)
  const name = basename(output, extension)
  return join(dirname(output), `${name}.unfinished-${id}${extension}`)
}

/**
 * Has a file written beside the output, and gives it the name of the output
 * when it is finished. Until then an earlier file stays as it is, and after an
 * error or a stop nothing is left.
 */
export async function writeWhole(
  output: string,
  stop: AbortSignal,
  write: (unfinished: string) => Promise<void>
): Promise<void> {
  const unfinished = unfinishedPath(output, process.pid)
  const remove = () => rmSync(unfinished, { force: true })
  process.once('exit', remove)
  try {
    await write(unfinished)
    stop.throwIfAborted()
    await rename(unfinished, output)
  } finally {
    remove()
    process.off('exit', remove)
  }
}
