/** What was published, and which of it holds now. */
import { z } from 'zod'
import { dropLinks } from '@/links'
import { encode, KEYS, readEntry, type ReviewStore } from '@/store'
import type { Review } from '@/view'

/** A file is kept in pieces of this size, because a store gives no parts. */
export const PIECE = 1024 * 1024

const nowShape = z.strictObject({
  /** Goes up with each change. */
  number: z.int().positive(),
  /** The one that is shown. */
  edition: z.string().nullable(),
  /** Can still be watched to the end. */
  before: z.string().nullable(),
  /** The only gate that may answer. */
  gate: z.string(),
  takesComments: z.boolean(),
})
export type Now = z.output<typeof nowShape>

const editionShape = z.strictObject({
  /** `putReview` wrote it, and nobody else can. */
  review: z.custom<Review>(
    (value) => typeof value === 'object' && value !== null
  ),
  /** The size of each file, by its id. */
  files: z.record(z.string(), z.int().nonnegative()),
})
export type Edition = z.output<typeof editionShape>

export const editionKey = (edition: string): string =>
  `${KEYS.editions}${edition}/review.json`
export const pieceKey = (edition: string, id: string, piece: number): string =>
  `${KEYS.editions}${edition}/files/${id}/${piece}`

export const readEdition = async (
  store: ReviewStore,
  edition: string
): Promise<Edition | undefined> =>
  (await readEntry(store, editionKey(edition), editionShape))?.value

const nowIn = (store: ReviewStore) => readEntry(store, KEYS.now, nowShape)

/** Undefined if nothing was ever published. */
export const readNow = async (store: ReviewStore): Promise<Now | undefined> =>
  (await nowIn(store))?.value

/** False if `seen` is not the newest number. That of a new store is 0. */
export async function change(
  store: ReviewStore,
  seen: number,
  now: Omit<Now, 'number'>
): Promise<boolean> {
  const found = await nowIn(store)
  if ((found?.value.number ?? 0) !== seen) return false
  // A link that was withdrawn stays so, even if that broke off
  if (!found?.value.edition && now.edition !== null) await dropLinks(store)
  const value = encode({ ...now, number: seen + 1 })
  return store.set(KEYS.now, value, found?.mark ?? null)
}

/** Shows nothing any more, logs everybody out and ends all links. Wins over every change. */
export async function withdraw(store: ReviewStore): Promise<void> {
  for (let isDone = false; !isDone; ) {
    const now = await readNow(store)
    if (!now) return
    isDone = await change(store, now.number, {
      ...{ edition: null, before: null },
      ...{ gate: now.gate, takesComments: false },
    })
  }
  await dropLinks(store)
  for (const key of await store.list(KEYS.sessions)) await store.delete(key)
}
