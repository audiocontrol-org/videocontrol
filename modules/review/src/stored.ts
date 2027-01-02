/** Gives the gate a review that was published into a store. */
import { wholeOf, type Part, type StoredFile } from '@/answers'
import { streamOf } from '@/bytes'
import { keyOfPiece, PIECE, readEdition, type Now } from '@/editions'
import type { ReviewPlace } from '@/gate'
import type { ReviewStore } from '@/store'
import { shownComments, shownPresses, takingInto } from '@/written'

/** One request sees one state of the store, whatever changes meanwhile. */
export interface Seen {
  store: ReviewStore
  now: Now
  page: ReviewPlace['page']
  /** Asked before each further piece of a long answer. */
  mayGoOn(edition: string): Promise<boolean>
}

/** Whether somebody may still have the files of an edition. */
export const isOpen = (
  { edition, before }: Pick<Now, 'edition' | 'before'>,
  asked: string | null
): asked is string => asked !== null && (asked === edition || asked === before)

/** A file that is kept in pieces. */
interface InPieces {
  store: ReviewStore
  keyOf(piece: number): string
  /** Asked before each further piece. */
  mayGoOn(): Promise<boolean>
}

async function* piecesOf(
  { first, last }: Part,
  { store, keyOf, mayGoOn }: InPieces
): AsyncGenerator<Uint8Array> {
  for (
    let piece = Math.floor(first / PIECE);
    piece * PIECE <= last;
    piece += 1
  ) {
    const start = piece * PIECE
    if (start > first && !(await mayGoOn())) {
      throw new Error('This cannot be seen any more')
    }
    const stored = await store.get(keyOf(piece))
    if (!stored) throw new Error(`Piece ${piece} is missing`)
    yield stored.value.subarray(Math.max(first - start, 0), last + 1 - start)
  }
}

export const fileInPieces = (size: number, pieces: InPieces): StoredFile => ({
  ...{ size, piece: PIECE },
  read: (part = wholeOf(size)) => streamOf(piecesOf(part, pieces)),
})

export const storedPlace = (seen: Seen): ReviewPlace => ({
  async review(edition = seen.now.edition) {
    if (!isOpen(seen.now, edition)) return undefined
    const found = await readEdition(seen.store, edition)
    if (!found) throw new Error('The review that is shown is missing')
    return found.review
  },
  comments: () => shownComments(seen.store),
  pressed: () => shownPresses(seen.store, seen.now.edition),
  takes: seen.now.takesComments
    ? takingInto(seen.store, seen.now.edition)
    : undefined,
  async file(id, edition) {
    if (!isOpen(seen.now, edition)) return undefined
    const found = await readEdition(seen.store, edition)
    if (!found || !Object.hasOwn(found.files, id)) return undefined
    // Those who may have it know where it is
    if (found.review.addresses) return undefined
    return fileInPieces(found.files[id], {
      store: seen.store,
      keyOf: (piece) => keyOfPiece(found, { edition, id, piece }),
      mayGoOn: () => seen.mayGoOn(edition),
    })
  },
  page: seen.page,
})
