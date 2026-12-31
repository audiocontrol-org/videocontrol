/** The scrapbook: things that are not part of the video. */
import { join } from 'node:path'
import { writeJson } from '@videocontrol/command'
import { repeated } from '@videocontrol/project'
import { z } from 'zod'
import { placeIfThere, readFrom, reviewIn } from '@/files'
import { idShape, text } from '@/seenShape'
import { scrapFile, scrapsOf, scrapStill } from '@/scraps'
import { endingOf, FILM_TYPES, PICTURE_TYPES, SOUND_TYPES } from '@/types'
import type { Scrap, ScrapGroup } from '@/view'

export const SCRAPBOOK = 'scrapbook.json'

const seconds = z.number().positive()
const named = {
  /** Stays the same, because comments and rounds name it. */
  id: idShape,
  name: text,
  note: text.optional(),
  /** Whether the director shows it to guests. */
  shown: z.boolean().optional(),
}
const filedShape = z.strictObject({
  ...{ ...named, file: text },
  /** What a picture shows, for those who cannot see it. */
  alt: text.optional(),
  /** A picture of a film. */
  still: text.optional(),
  length: seconds.optional(),
  /** From 0 to 100, at equal distances. */
  loudness: z.array(z.int().min(0).max(100)).min(1).optional(),
})
const scrapShape = z.union([z.strictObject({ ...named, text }), filedShape])
export const scrapbookShape = z.array(
  z.strictObject({
    name: text,
    at: z.iso.date(),
    says: text.optional(),
    scraps: z.array(scrapShape),
  })
)
export type WrittenGroup = z.output<typeof scrapbookShape>[number]
export type WrittenScrap = z.output<typeof scrapShape>
type FiledScrap = z.output<typeof filedShape>

/** The oldest group first. */
export async function readScrapbook(
  folder: string
): Promise<readonly WrittenGroup[]> {
  const groups = (await readFrom(folder, SCRAPBOOK, scrapbookShape)) ?? []
  const twice = repeated(scrapsOf(groups).map(({ id }) => id))
  if (twice === undefined) return groups
  throw new Error(`review/${SCRAPBOOK} has two scraps "${twice}"`)
}

export const writeScrapbook = (
  folder: string,
  groups: readonly WrittenGroup[]
): Promise<void> => writeJson(join(reviewIn(folder), SCRAPBOOK), groups)

/** What a file can be here. Undefined if the page cannot show it. */
export function typeOfFile(
  path: string
): 'picture' | 'film' | 'sound' | undefined {
  const has = (types: Readonly<Record<string, string>>) =>
    Object.hasOwn(types, endingOf(path))
  if (has(FILM_TYPES)) return 'film'
  if (has(PICTURE_TYPES)) return 'picture'
  return has(SOUND_TYPES) ? 'sound' : undefined
}

/** Says which files a scrapbook takes. */
export const cannotShow = (path: string): string =>
  `cannot show ${path}. A film ends in ${endings(FILM_TYPES)}, a picture in ${endings(PICTURE_TYPES)}, a sound in ${endings(SOUND_TYPES)}`
const endings = (types: Readonly<Record<string, string>>): string =>
  Object.keys(types)
    .map((one) => `.${one}`)
    .join(', ')

/** Makes a file available to the page, and returns its id. */
type Add = (id: string, place: string) => string

async function whatIs(
  folder: string,
  scrap: FiledScrap,
  add: Add
): Promise<Scrap['is']> {
  const { id, file, still } = scrap
  const need = <Value>(value: Value | undefined, name: string): Value => {
    if (value !== undefined) return value
    throw new Error(
      `review/${SCRAPBOOK}: "${id}" has no "${name}". "videocontrol-review scrap" writes all that is needed`
    )
  }
  const type = typeOfFile(file)
  if (type === undefined) {
    throw new Error(`review/${SCRAPBOOK}: "${id}" ${cannotShow(file)}`)
  }
  const place = await placeIfThere(folder, file)
  if (place === undefined) return { type: 'missing', path: file }
  const own = () => add(scrapFile(id, endingOf(file)), place)
  switch (type) {
    case 'picture':
      return { type, alt: need(scrap.alt, 'alt'), file: own() }
    case 'sound': {
      const length = need(scrap.length, 'length')
      const loudness = need(scrap.loudness, 'loudness')
      return { type, length, loudness, file: own() }
    }
    case 'film': {
      const length = need(scrap.length, 'length')
      const path = need(still, 'still')
      const picture = await placeIfThere(folder, path)
      if (picture === undefined) return { type: 'missing', path }
      return {
        ...{ type, length, file: own() },
        still: add(scrapStill(id, endingOf(path)), picture),
      }
    }
  }
}

/** What names it comes first, because the director cannot hide it then. */
const withShown = (
  { shown }: WrittenScrap,
  { seen, fate }: Pick<Scrap, 'seen' | 'fate'>
): Pick<Scrap, 'seen' | 'fate'> => ({
  seen: seen ?? (shown ? { by: 'director' } : undefined),
  fate,
})

/** All groups as the page shows them, the newest first. */
export async function describeScraps(
  folder: string,
  written: readonly WrittenGroup[],
  add: Add,
  knownOf: (id: string) => Pick<Scrap, 'seen' | 'fate'>
): Promise<readonly ScrapGroup[]> {
  const describeOne = async (scrap: WrittenScrap): Promise<Scrap> => ({
    ...{ id: scrap.id, name: scrap.name, note: scrap.note },
    is:
      'text' in scrap
        ? { type: 'note', text: scrap.text }
        : await whatIs(folder, scrap, add),
    ...withShown(scrap, knownOf(scrap.id)),
  })
  const groups = await Promise.all(
    written.map(async ({ name, at, says, scraps }) => ({
      ...{ name, at, says },
      scraps: await Promise.all(scraps.map(describeOne)),
    }))
  )
  return groups.reverse()
}
