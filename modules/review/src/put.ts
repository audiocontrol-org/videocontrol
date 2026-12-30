/** Puts a review into a store, beside the one that is shown there. */
import { open } from 'node:fs/promises'
import { editionKey, PIECE, pieceKey, type Edition } from '@/editions'
import type { Described } from '@/review'
import { encode, randomKey, type ReviewStore } from '@/store'

/** Keeps a file in pieces. Returns its size. */
async function putFile(
  store: ReviewStore,
  path: string,
  keyOf: (piece: number) => string
): Promise<number> {
  const file = await open(path)
  try {
    let size = 0
    for (let piece = 0; ; piece += 1) {
      const { bytesRead, buffer } = await file.read({
        buffer: new Uint8Array(PIECE),
        position: size,
      })
      if (bytesRead === 0) return size
      await store.set(keyOf(piece), buffer.subarray(0, bytesRead), null)
      size += bytesRead
      if (bytesRead < PIECE) return size
    }
  } finally {
    await file.close()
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
  await store.set(editionKey(edition), encode(whole), null)
  return edition
}
