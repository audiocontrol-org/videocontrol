/** Finds the place for a file that a command writes. */
import {
  access,
  constants,
  lstat,
  readlink,
  realpath,
  stat,
} from 'node:fs/promises'
import { dirname, extname, resolve } from 'node:path'
import { ifThere } from '@videocontrol/command'

/** What is at a path, or at the end of a link there. */
const look = (path: string) => ifThere(stat(path, { bigint: true }))

const isLink = async (path: string): Promise<boolean> =>
  (await ifThere(lstat(path)))?.isSymbolicLink() ?? false

/** Throws if no file with this ending can be written at a path. */
async function checkPlace(path: string, extension: string): Promise<void> {
  if (extname(path).toLowerCase() !== extension) {
    throw new Error(`The output must end in ${extension}: ${path}`)
  }
  const folder = dirname(path)
  if (!(await look(folder))?.isDirectory()) {
    throw new Error(`There is no folder ${folder} to write to`)
  }
  if ((await look(path))?.isDirectory()) {
    throw new Error(`${path} is a folder, not a file to write`)
  }
  try {
    await access(folder, constants.W_OK)
  } catch {
    throw new Error(`The folder ${folder} cannot be written to`)
  }
}

/**
 * Finds the place for a new file, before the work for it begins. A link leads
 * to its target, also if that does not exist yet, so that the link stays.
 */
export async function checkOutput(
  out: string,
  extension: string
): Promise<string> {
  const path = resolve(out)
  await checkPlace(path, extension)
  if (!(await isLink(path))) return path
  // Links in a circle have already failed above
  const target = resolve(await realpath(dirname(path)), await readlink(path))
  return checkOutput(target, extension)
}

/** Throws if the output would replace a file that the animation is made of. */
export async function refuseOwnFiles(
  output: string,
  own: readonly string[]
): Promise<void> {
  const there = await look(output)
  if (!there) return
  for (const path of own) {
    // Not by the names, which can differ for the same file
    const file = await look(path)
    if (file?.ino === there.ino && file.dev === there.dev) {
      throw new Error(
        `${output} is a file of the animation. Choose another name`
      )
    }
  }
}
