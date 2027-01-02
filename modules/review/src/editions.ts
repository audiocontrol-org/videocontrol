/** What was published of a video, and which of it holds now. */
import { z } from 'zod'
import { dropLinks } from '@/links'
import { numberedEntry } from '@/numbered'
import { KEYS, readEntry, type ReviewStore } from '@/store'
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
  takesComments: z.boolean(),
})
export type Now = z.output<typeof nowShape>

const editionShape = z.strictObject({
  /** `putReview` wrote it, and nobody else can. */
  review: z
    .custom<Review>((value) => typeof value === 'object' && value !== null)
    // Those from before there were scrapbooks have none
    .transform((review) => ({
      ...review,
      ...{ scrapbook: review.scrapbook ?? [], keptBack: review.keptBack ?? 0 },
    })),
  /** The size of each file, by its id. */
  files: z.record(z.string(), z.int().nonnegative()),
  /**
   * The hash of each piece of each file. Editions share what is the same in
   * them. Those from before that have pieces of their own.
   */
  pieces: z.record(z.string(), z.array(z.string())).optional(),
})
export type Edition = z.output<typeof editionShape>

export const editionKey = (edition: string): string =>
  `${KEYS.editions}${edition}/review.json`
/** A piece that any edition of the video can show, by the hash of it. */
export const contentKey = (hash: string): string =>
  `${KEYS.contents}${hash}/piece`
/** All pieces of a file are below it, in an edition with pieces of its own. */
export const filesKey = (edition: string, id: string): string =>
  `${KEYS.editions}${edition}/files/${id}/`
export const pieceKey = (edition: string, id: string, piece: number): string =>
  `${filesKey(edition, id)}${piece}`

/** The same, with the mark that is needed to change it. */
export const editionEntry = (store: ReviewStore, edition: string) =>
  readEntry(store, editionKey(edition), editionShape)

export const readEdition = async (
  store: ReviewStore,
  edition: string
): Promise<Edition | undefined> => (await editionEntry(store, edition))?.value

/** Where a piece of a file of an edition is kept. */
export const keyOfPiece = (
  { pieces }: Edition,
  { edition, id, piece }: { edition: string; id: string; piece: number }
): string =>
  pieces ? contentKey(pieces[id][piece]) : pieceKey(edition, id, piece)

/** The stage that a video was at when this was published. */
export async function stageIn(
  store: ReviewStore,
  edition: string
): Promise<string> {
  const found = await readEdition(store, edition)
  if (!found) throw new Error('The review that is shown is missing')
  return found.review.stage
}

const { read, change: changeNow, enforce } = numberedEntry(KEYS.now, nowShape)

/** Undefined if nothing was ever published. */
export const readNow = read

/** What people can read: what is shown, and the one before, to its end. */
export async function readableIn(
  store: ReviewStore
): Promise<readonly { id: string; edition: Edition | undefined }[]> {
  const now = await readNow(store)
  const ids = [now?.edition, now?.before].filter((one) => one != null)
  return Promise.all(
    ids.map(async (id) => ({ id, edition: await readEdition(store, id) }))
  )
}

/** False if `seen` is not the newest number. That of a new store is 0. */
export const change = (
  store: ReviewStore,
  seen: number,
  now: Omit<Now, 'number'>
): Promise<boolean> =>
  changeNow(store, seen, now, async (before) => {
    // A link that was withdrawn stays so, even if that broke off
    if (!before?.edition && now.edition !== null) await dropLinks(store)
  })

/** Shows nothing any more, and ends all links. Wins over every change. */
export async function withdraw(store: ReviewStore): Promise<void> {
  const isDone = await enforce(store, () => ({
    ...{ edition: null, before: null, takesComments: false },
  }))
  if (isDone) await dropLinks(store)
}
