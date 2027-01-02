/** Makes and ends the link for friends. */
import { stat } from 'node:fs/promises'
import { errorMessage } from '@videocontrol/video-core'
import { clearOthers } from '@/clear'
import type { PublicFiles } from '@/drivers/files'
import { readEdition, readNow } from '@/editions'
import {
  dropLinks,
  FILM,
  FILM_PICTURE,
  filmKey,
  filmPictureKey,
  linkId,
  linkIds,
  linkedAddresses,
  linkKey,
  type Link,
} from '@/links'
import { clearPublic, hasPublic, putPublic } from '@/publicFiles'
import { putFile, setNew } from '@/put'
import { encode, KEYS, randomKey, type ReviewStore } from '@/store'

/** Removes the videos that no link opens. */
export const clearFilms = async (store: ReviewStore): Promise<void> =>
  clearOthers(store, KEYS.films, await linkIds(store))

/** Deletes the public files that neither the review nor a link names. */
export async function clearShown(
  section: ReviewStore,
  files: PublicFiles
): Promise<void> {
  const now = await readNow(section)
  const shown = [now?.edition, now?.before].filter((one) => one != null)
  const editions = await Promise.all(
    shown.map((edition) => readEdition(section, edition))
  )
  await clearPublic(section, files, [
    ...editions.flatMap((one) => Object.values(one?.review.addresses ?? {})),
    ...(await linkedAddresses(section)),
  ])
}

/**
 * Deletes the public files that nothing names any more, after something has
 * ended. Says so if they cannot be deleted, because they are still there then.
 */
export async function clearEnded(
  section: ReviewStore,
  files: PublicFiles | undefined,
  { done, next }: { done: string; next: string }
): Promise<void> {
  try {
    if (files) await clearShown(section, files)
    else if (await hasPublic(section))
      throw new Error('"files" is missing in the description of the place')
  } catch (error) {
    throw new Error(
      `${done}, but its files can still be opened by whoever has their addresses: ${errorMessage(error)}. ${next} when that is solved`,
      { cause: error }
    )
  }
}

/** What a link opens. */
interface Shared {
  path: string
  /** Where the picture is that is seen before the video plays. */
  picture: string | undefined
}

/** Puts a copy into the store, for this link alone. */
async function putCopy(
  store: ReviewStore,
  id: string,
  { path, picture }: Shared
): Promise<Pick<Link, 'size' | 'picture'>> {
  const size = await putFile(store, path, (piece) => filmKey(id, piece))
  if (picture === undefined) return { size }
  const keyOf = (piece: number) => filmPictureKey(id, piece)
  return { size, picture: await putFile(store, picture, keyOf) }
}

/** Puts both where everybody can open them. */
async function putElsewhere(
  store: ReviewStore,
  files: PublicFiles,
  { path, picture }: Shared
): Promise<Pick<Link, 'size' | 'at'>> {
  const paths = new Map([[FILM, path]])
  if (picture !== undefined) paths.set(FILM_PICTURE, picture)
  const addresses = await putPublic(store, files, paths)
  return {
    size: (await stat(path)).size,
    at: { film: addresses[FILM], picture: addresses[FILM_PICTURE] },
  }
}

/**
 * Gives a video a link of its own, and returns the key in it. The link opens
 * this video, also when something else is published. Its files go to `at`, if
 * there is such a place, and into the store otherwise.
 */
export async function shareFilm(
  store: ReviewStore,
  { path, picture, ...about }: Pick<Link, 'title' | 'version'> & Shared,
  at?: PublicFiles
): Promise<string> {
  const key = randomKey()
  const id = await linkId(key)
  const shared = { path, picture }
  const kept = at
    ? await putElsewhere(store, at, shared)
    : await putCopy(store, id, shared)
  const link: Link = { key, ...about, ...kept }
  await setNew(store, linkKey(id), encode(link))
  return key
}

/** Ends the link with this key, and leaves the others. */
export async function endLink(store: ReviewStore, key: string): Promise<void> {
  await store.delete(linkKey(await linkId(key)))
  await clearFilms(store)
}

export async function endLinks(store: ReviewStore): Promise<void> {
  await dropLinks(store)
  await clearFilms(store)
}
