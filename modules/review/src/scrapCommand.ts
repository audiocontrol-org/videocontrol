/** Puts something into the scrapbook. */
import { constants } from 'node:fs'
import { copyFile, mkdir, readdir, stat } from 'node:fs/promises'
import { join, parse, resolve } from 'node:path'
import { ifThere, leaveOut, writeJson } from '@videocontrol/command'
import { readComments } from '@/commentsFile'
import { readSettings, reviewIn } from '@/files'
import { makeOnce } from '@/makeOnce'
import { measureFilm, measureSound } from '@/measure'
import {
  cannotShow,
  readScrapbook,
  SCRAPBOOK,
  typeOfFile,
  type WrittenScrap,
} from '@/scrapbook'
import { scrapsOf } from '@/scraps'
import { pictureAt } from '@/stills'
import { endingOf } from '@/types'

/** Git leaves this folder out: films and sounds are too large for it. */
const FILES = 'review/scrapbook'

export interface NewScrap {
  group: string
  title: string
  note: string | undefined
  /** One of these. */
  is: { text: string } | { file: string }
  /** What a picture shows. */
  alt: string | undefined
  /** The time of the picture of a film. */
  still: number | undefined
}

/** A name for files and addresses that nothing has yet. */
function newId(title: string, taken: ReadonlySet<string>): string {
  const plain =
    title
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.join('-') ?? 'scrap'
  let id = plain
  for (let number = 2; taken.has(id); number += 1) id = `${plain}-${number}`
  return id
}

/** All that the page needs of a file, without its place in the project. */
async function measured(
  file: string,
  { alt, still, title }: NewScrap
): Promise<{ about: object; still?: number }> {
  switch (typeOfFile(file)) {
    case undefined:
      throw new Error(`The scrapbook ${cannotShow(file)}`)
    case 'picture':
      if (alt !== undefined) return { about: { alt } }
      throw new Error(
        `Say with --alt what the picture shows, for people who cannot see it, such as --alt "A boat on dark water"`
      )
    case 'sound':
      return { about: await measureSound(file) }
    case 'film': {
      const length = await measureFilm(file)
      if (still === undefined || still < length)
        return { about: { length }, still: still ?? length / 2 }
      throw new Error(
        `--still ${still} is after the end of "${title}", which has ${length.toFixed(1)} seconds`
      )
    }
  }
}

/** Copies a file into the scrapbook, with a picture if it is a film. */
async function keepFile(
  folder: string,
  from: string,
  scrap: NewScrap,
  taken: ReadonlySet<string>
): Promise<WrittenScrap> {
  if (!(await ifThere(stat(from)))?.isFile()) {
    throw new Error(`There is no file ${from}`)
  }
  const { about, still } = await measured(from, scrap)
  const files = join(folder, FILES)
  await leaveOut(folder, [`/${FILES}/`])
  await mkdir(files, { recursive: true })
  const others = (await readdir(files)).filter(
    (name) => join(files, name) !== from
  )
  const id = newId(
    scrap.title,
    new Set([...taken, ...others.map((name) => parse(name).name)])
  )
  const file = `${id}.${endingOf(from)}`
  const to = join(files, file)
  if (to !== from) await copyFile(from, to, constants.COPYFILE_EXCL)
  const kept = {
    ...{ id, name: scrap.title, note: scrap.note },
    ...{ file: `${FILES}/${file}`, ...about },
  }
  if (still === undefined) return kept
  await makeOnce(join(files, `${id}.jpg`), pictureAt(to, still))
  return { ...kept, still: `${FILES}/${id}.jpg` }
}

/** Returns the id, and whether there is a file that Git does not have. */
export async function addScrap(
  folder: string,
  here: string,
  scrap: NewScrap
): Promise<{ id: string; hasFile: boolean }> {
  // Throws if there is no review
  await readSettings(folder)
  const groups = await readScrapbook(folder)
  const taken = new Set([
    ...scrapsOf(groups).map(({ id }) => id),
    // What was written about one that is gone is not about a new one
    ...(await readComments(folder)).flatMap(({ about }) =>
      about.type === 'scrap' ? [about.scrap] : []
    ),
  ])
  const { group, title, note, is } = scrap
  const added: WrittenScrap =
    'text' in is
      ? { id: newId(title, taken), name: title, note, text: is.text }
      : await keepFile(folder, resolve(here, is.file), scrap, taken)
  const isThere = groups.some(({ name }) => name === group)
  const at = new Date().toISOString().slice(0, 10)
  await writeJson(
    join(reviewIn(folder), SCRAPBOOK),
    isThere
      ? groups.map((one) =>
          one.name === group ? { ...one, scraps: [...one.scraps, added] } : one
        )
      : [...groups, { name: group, at, scraps: [added] }]
  )
  return { id: added.id, hasFile: 'file' in is }
}
