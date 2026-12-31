/** Makes and ends the link for friends. */
import { clearOthers } from '@/clear'
import { filmKey, linkKey, type Link } from '@/friends'
import { putFile, setNew } from '@/put'
import { encode, hashOf, KEYS, randomKey, type ReviewStore } from '@/store'

/** Removes the videos that no link opens. */
export async function clearFilms(store: ReviewStore): Promise<void> {
  const links = await store.list(KEYS.links)
  const ids = links.map((key) => key.slice(KEYS.links.length))
  await clearOthers(store, KEYS.films, ids)
}

/**
 * Gives a video a link of its own, and returns the key in it. The video is a
 * copy, so that it does not change when something else is published.
 */
export async function shareFilm(
  store: ReviewStore,
  { path, ...about }: Pick<Link, 'title' | 'version'> & { path: string }
): Promise<string> {
  const key = randomKey()
  const id = await hashOf(key)
  const size = await putFile(store, path, (piece) => filmKey(id, piece))
  const link: Link = { key, ...about, size }
  await setNew(store, linkKey(id), encode(link))
  return key
}

/** The links go first: from then on nobody can watch. */
export async function endLinks(store: ReviewStore): Promise<void> {
  for (const key of await store.list(KEYS.links)) await store.delete(key)
  await clearFilms(store)
}
