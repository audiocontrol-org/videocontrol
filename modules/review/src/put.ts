/** Puts a review into a store, beside the one that is shown there. */
import { open } from 'node:fs/promises'
import { atOnce } from '@/atOnce'
import { contentKey, editionKey, PIECE, type Edition } from '@/editions'
import type { Described } from '@/review'
import { encode, hashOf, KEYS, randomKey, type ReviewStore } from '@/store'

/** Does something with each piece of a file. Returns the size of the file. */
async function eachPiece(
  path: string,
  run: (bytes: Uint8Array<ArrayBuffer>, piece: number) => Promise<void>
): Promise<number> {
  const file = await open(path)
  try {
    const { size } = await file.stat()
    const pieces = Array.from(
      { length: Math.ceil(size / PIECE) },
      (_, at) => at
    )
    await atOnce(pieces, async (piece) => {
      const start = piece * PIECE
      const length = Math.min(PIECE, size - start)
      const { bytesRead, buffer } = await file.read({
        ...{ buffer: new Uint8Array(length), position: start },
      })
      if (bytesRead !== length) throw new Error(`${path} was changed meanwhile`)
      await run(buffer, piece)
    })
    return size
  } finally {
    await file.close()
  }
}

/** Keeps a file in pieces. Returns its size. */
export const putFile = (
  store: ReviewStore,
  path: string,
  keyOf: (piece: number) => string
): Promise<number> =>
  eachPiece(path, (bytes, piece) => setNew(store, keyOf(piece), bytes))

/** Puts an entry there that nobody else can know of, trying three times. */
export async function setNew(
  store: ReviewStore,
  key: string,
  value: Uint8Array
): Promise<void> {
  for (let tries = 1; ; tries += 1) {
    try {
      // False means that it got there before the line broke
      await store.set(key, value, null)
      return
    } catch (error) {
      if (tries === 3) throw error
    }
  }
}

/**
 * Shows nothing yet, and sends only what is not there already. Returns the id of
 * the new edition.
 */
export async function putReview(
  store: ReviewStore,
  { review, files }: Pick<Described, 'review' | 'files'>
): Promise<string> {
  const edition = randomKey()
  // A piece is there as a whole or not at all, also if an upload broke off
  const there = new Set(await store.list(KEYS.contents))
  const sizes: Edition['files'] = {}
  const pieces: NonNullable<Edition['pieces']> = {}
  for (const [id, path] of files) {
    const hashes: string[] = []
    sizes[id] = await eachPiece(path, async (bytes, piece) => {
      hashes[piece] = await hashOf(bytes)
      const key = contentKey(hashes[piece])
      if (there.has(key)) return
      await setNew(store, key, bytes)
      there.add(key)
    })
    pieces[id] = hashes
  }
  const whole: Edition = {
    review: { ...review, edition },
    files: sizes,
    pieces,
  }
  await setNew(store, editionKey(edition), encode(whole))
  return edition
}
