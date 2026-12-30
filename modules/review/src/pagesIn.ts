/** The files of the review's own pages, which lie in the store beside it. */
import type { StoredFile } from '@/answers'
import { streamOf } from '@/bytes'
import { KEYS, type ReviewStore } from '@/store'

export const pageKey = (gate: string, name: string): string =>
  `${KEYS.gates}${gate}/${name}`

/** A gate has the pages that were made together with it. */
export const pagesIn =
  (store: ReviewStore, gate: string) =>
  async (name: string): Promise<StoredFile | undefined> => {
    const stored = await store.get(pageKey(gate, name))
    if (!stored) return undefined
    const { value } = stored
    return {
      size: value.length,
      read: ({ first, last } = { first: 0, last: value.length - 1 }) =>
        streamOf(
          (async function* () {
            yield value.subarray(first, last + 1)
          })()
        ),
    }
  }
