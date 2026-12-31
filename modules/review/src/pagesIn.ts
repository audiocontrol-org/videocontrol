/** The files of the review's own pages, which lie in the store beside it. */
import { fileFrom, type StoredFile } from '@/answers'
import { KEYS, type ReviewStore } from '@/store'

export const pageKey = (gate: string, name: string): string =>
  `${KEYS.gates}${gate}/${name}`

/** A gate has the pages that were made together with it. */
export const pagesIn =
  (store: ReviewStore, gate: string) =>
  async (name: string): Promise<StoredFile | undefined> => {
    const stored = await store.get(pageKey(gate, name))
    return stored && fileFrom(stored.value)
  }
