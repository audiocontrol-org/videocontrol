/** Gives the gate a review that was published into a store. */
import { wholeOf, type Part } from '@/answers'
import { streamOf } from '@/bytes'
import { PIECE, pieceKey, readEdition, type Now } from '@/editions'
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

async function* piecesOf(
  { store, mayGoOn }: Seen,
  [edition, id]: readonly [edition: string, id: string],
  { first, last }: Part
): AsyncGenerator<Uint8Array> {
  for (
    let piece = Math.floor(first / PIECE);
    piece * PIECE <= last;
    piece += 1
  ) {
    const start = piece * PIECE
    if (start > first && !(await mayGoOn(edition))) {
      throw new Error('This cannot be seen any more')
    }
    const stored = await store.get(pieceKey(edition, id, piece))
    if (!stored) throw new Error(`A piece of ${id} is missing`)
    yield stored.value.subarray(Math.max(first - start, 0), last + 1 - start)
  }
}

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
    const files = (await readEdition(seen.store, edition))?.files ?? {}
    if (!Object.hasOwn(files, id)) return undefined
    const size = files[id]
    return {
      ...{ size, piece: PIECE },
      read: (part = wholeOf(size)) =>
        streamOf(piecesOf(seen, [edition, id], part)),
    }
  },
  page: seen.page,
})
