/** The links for friends, as the store keeps them. */
import { z } from 'zod'
import { hashOf, idsIn, KEYS, readEntry, type ReviewStore } from '@/store'

const linkShape = z.strictObject({
  /** Ends the address. Kept, so that the same link can be told again. */
  key: z.string(),
  title: z.string(),
  /** Null if something made up is tried. */
  version: z.string().nullable(),
  size: z.int().nonnegative(),
  /** The size of the picture that is seen before the video plays. */
  picture: z.int().nonnegative().optional(),
  /** Where everybody can open both. Undefined if the gate has them. */
  at: z.strictObject({ film: z.url(), picture: z.url().optional() }).optional(),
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

export const linkIds = (store: ReviewStore): Promise<readonly string[]> =>
  idsIn(store, KEYS.links)

/** Where files are that links open, as far as they are not in the store. */
export async function linkedAddresses(
  store: ReviewStore
): Promise<readonly string[]> {
  const links = await Promise.all(
    (await linkIds(store)).map((id) => linkAt(store, id))
  )
  return links.flatMap((link) =>
    [link?.at?.film, link?.at?.picture].filter((one) => one !== undefined)
  )
}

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
