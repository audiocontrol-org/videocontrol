/**
 * The files of a video at a place where everybody can open them. Nobody can
 * guess where that is: each video has a folder with a random name, and a file is
 * named by what is in it. So no name tells anything.
 */
import { fingerprintOf } from '@videocontrol/command'
import { z } from 'zod'
import { atOnce } from '@/atOnce'
import type { PublicFiles } from '@/drivers/files'
import { encode, KEYS, randomKey, readEntry, type ReviewStore } from '@/store'
import { threeTimes } from '@/threeTimes'
import { endingOf, FILE_TYPES } from '@/types'

/** Where files are, by their ids. */
export type Addresses = Readonly<Record<string, string>>

const folderShape = z.string().regex(/^[0-9a-f]{64}$/)

const folderIn = (section: ReviewStore) =>
  readEntry(section, KEYS.folder, folderShape)

/** Whether files of this video can be at a public place. */
export const hasPublic = async (section: ReviewStore): Promise<boolean> =>
  (await folderIn(section)) !== undefined

/** The folder of a video. Makes up a name if it has none yet. */
async function folderFor(section: ReviewStore): Promise<string> {
  const found = await folderIn(section)
  if (found) return found.value
  await section.set(KEYS.folder, encode(randomKey()), null)
  // Another one may have been faster
  const made = await folderIn(section)
  if (made) return made.value
  throw new Error('The folder for public files was not kept')
}

function typeOf(id: string): string {
  const ending = endingOf(id)
  if (Object.hasOwn(FILE_TYPES, ending)) return FILE_TYPES[ending]
  throw new Error(`${id} is not a kind of file that belongs to a review`)
}

/** Sends what is not there yet. Returns the address of each file, by its id. */
export async function putPublic(
  section: ReviewStore,
  files: PublicFiles,
  paths: ReadonlyMap<string, string>
): Promise<Addresses> {
  const folder = await folderFor(section)
  const there = new Set(await files.list(`${folder}/`))
  const addresses: Record<string, string> = {}
  /** What to send, by its key. The same file can have several ids. */
  const missing = new Map<string, { path: string; type: string }>()
  for (const [id, path] of paths) {
    const key = `${folder}/${await fingerprintOf(path)}.${endingOf(id)}`
    const type = typeOf(id)
    addresses[id] = `${files.address}/${key}`
    if (!there.has(key)) missing.set(key, { path, type })
  }
  await atOnce([...missing], ([key, { path, type }]) =>
    threeTimes(() => files.put(key, path, type))
  )
  return addresses
}

/** Deletes what is in the folder of the video and not among these addresses. */
export async function clearPublic(
  section: ReviewStore,
  files: PublicFiles,
  keep: readonly string[]
): Promise<void> {
  const found = await folderIn(section)
  if (!found) return
  const kept = new Set(keep)
  const there = await files.list(`${found.value}/`)
  const old = there.filter((key) => !kept.has(`${files.address}/${key}`))
  await atOnce(old, (key) => files.delete(key))
  // The next files get another folder, so that nobody knows it already
  if (old.length === there.length) await section.delete(KEYS.folder)
}
