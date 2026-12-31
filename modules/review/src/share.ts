/** Makes and ends the link for friends. */
import { clearOthers } from '@/clear'
import {
  dropLinks,
  filmKey,
  filmPictureKey,
  linkId,
  linkIds,
  linkKey,
  type Link,
} from '@/links'
import { putFile, setNew } from '@/put'
import { encode, KEYS, randomKey, type ReviewStore } from '@/store'

/** Removes the videos that no link opens. */
export const clearFilms = async (store: ReviewStore): Promise<void> =>
  clearOthers(store, KEYS.films, await linkIds(store))

/**
 * Gives a video a link of its own, and returns the key in it. The video is a
 * copy, so that it does not change when something else is published.
 */
export async function shareFilm(
  store: ReviewStore,
  {
    path,
    picture,
    ...about
  }: Pick<Link, 'title' | 'version'> & {
    path: string
    /** Where the picture is that is seen before the video plays. */
    picture: string | undefined
  }
): Promise<string> {
  const key = randomKey()
  const id = await linkId(key)
  const size = await putFile(store, path, (piece) => filmKey(id, piece))
  const link: Link = { key, ...about, size }
  if (picture !== undefined)
    link.picture = await putFile(store, picture, (piece) =>
      filmPictureKey(id, piece)
    )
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
