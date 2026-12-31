/** Puts a review into a store, beside the one that is shown there. */
import { open } from 'node:fs/promises'
import { atOnce } from '@/atOnce'
import { editionKey, PIECE, pieceKey, type Edition } from '@/editions'
import type { Described } from '@/review'
import { encode, randomKey, type ReviewStore } from '@/store'

/** Keeps a file in pieces. Returns its size. */
export async function putFile(
  store: ReviewStore,
  path: string,
  keyOf: (piece: number) => string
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
      await setNew(store, keyOf(piece), buffer)
    })
    return size
  } finally {
    await file.close()
  }
}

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

/** Shows nothing yet. Returns the id of the new edition. */
export async function putReview(
  store: ReviewStore,
  { review, files }: Pick<Described, 'review' | 'files'>
): Promise<string> {
  const edition = randomKey()
  const sizes: Edition['files'] = {}
  for (const [id, path] of files)
    sizes[id] = await putFile(store, path, (piece) =>
      pieceKey(edition, id, piece)
    )
  const whole: Edition = { review: { ...review, edition }, files: sizes }
  await setNew(store, editionKey(edition), encode(whole))
  return edition
}
