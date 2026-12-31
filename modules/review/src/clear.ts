import { atOnce } from '@/atOnce'
import type { ReviewStore } from '@/store'

/** Removes all that is kept below a prefix. */
export const clearAll = (store: ReviewStore, prefix: string): Promise<void> =>
  clearOthers(store, prefix, [])

/** Removes all that is kept by an id below a prefix, but for these ids. */
export async function clearOthers(
  store: ReviewStore,
  prefix: string,
  ids: readonly string[]
): Promise<void> {
  const keys = (await store.list(prefix)).filter(
    (key) => !ids.some((id) => key.startsWith(`${prefix}${id}/`))
  )
  await atOnce(keys, (key) => store.delete(key))
}
