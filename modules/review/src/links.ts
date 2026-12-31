/** The links for friends, as the store keeps them. */
import { z } from 'zod'
import { hashOf, KEYS, readEntry, type ReviewStore } from '@/store'

const linkShape = z.strictObject({
  /** Ends the address. Kept, so that the same link can be told again. */
  key: z.string(),
  title: z.string(),
  /** Null if something made up is tried. */
  version: z.string().nullable(),
  size: z.int().nonnegative(),
  /** The size of the picture that is seen before the video plays. */
  picture: z.int().nonnegative().optional(),
})
export type Link = z.output<typeof linkShape>

/** A link and its video are found by the hash of the key. */
export const linkId = (key: string): Promise<string> => hashOf(key)
export const linkKey = (id: string): string => `${KEYS.links}${id}`
export const filmKey = (id: string, piece: number): string =>
  `${KEYS.films}${id}/${piece}`
export const filmPictureKey = (id: string, piece: number): string =>
  `${KEYS.films}${id}/picture/${piece}`

export const pathOf = (key: string): string => `/watch/${key}`

/** What the page for friends asks for, below its own address. */
export const FILM = 'video.mp4'
export const FILM_PICTURE = 'picture.jpg'

export const linkAt = async (
  store: ReviewStore,
  id: string
): Promise<Link | undefined> =>
  (await readEntry(store, linkKey(id), linkShape))?.value

export const linkIds = async (store: ReviewStore): Promise<readonly string[]> =>
  (await store.list(KEYS.links)).map((key) => key.slice(KEYS.links.length))

/** The link that friends have. Undefined if there is none. */
export async function linkIn(store: ReviewStore): Promise<Link | undefined> {
  for (const id of await linkIds(store)) {
    const link = await linkAt(store, id)
    if (link && link.version !== null) return link
  }
  return undefined
}

/** From then on nobody can watch, not even the rest of a video. */
export async function dropLinks(store: ReviewStore): Promise<void> {
  for (const id of await linkIds(store)) await store.delete(linkKey(id))
}
