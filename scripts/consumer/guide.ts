/** Reads the guide for authors, so that what it tells them can be tried. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { REPOSITORY } from '@/scripts/consumer/run'

const GUIDE = join(REPOSITORY, 'modules/render/README.md')

/** Blocks of commands, by the word after "bash". */
type Purpose = 'pack' | 'browser' | 'try'

export interface Guide {
  /** The text of each file that the guide tells the reader to save. */
  readonly files: ReadonlyMap<string, string>
  /** All commands for a purpose. Throws if there are none. */
  commands(purpose: Purpose): string
}

/** A block with a word after its language: a file, or commands to try. */
const BLOCK = /^```(\w+) (\S+)\n(.*?)^```$/gms

export async function readGuide(): Promise<Guide> {
  const files = new Map<string, string>()
  const commands = new Map<string, string>()
  const text = await readFile(GUIDE, 'utf8')
  for (const [, language, name, content] of text.matchAll(BLOCK)) {
    if (language === 'bash') {
      commands.set(name, (commands.get(name) ?? '') + content)
    } else if (files.has(name)) {
      throw new Error(`${GUIDE} has two files with the name ${name}`)
    } else {
      files.set(name, content)
    }
  }
  return {
    files,
    commands(purpose) {
      const lines = commands.get(purpose)
      if (lines !== undefined) return lines
      throw new Error(`${GUIDE} has no commands that are marked "${purpose}"`)
    },
  }
}

/** Saves files of the guide in a folder: those that are named, or else all. */
export async function saveFiles(
  { files }: Guide,
  folder: string,
  names: Iterable<string> = files.keys()
): Promise<void> {
  for (const name of names) {
    const content = files.get(name)
    if (content === undefined) throw new Error(`${GUIDE} has no file ${name}`)
    const file = join(folder, name)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, content)
  }
}
