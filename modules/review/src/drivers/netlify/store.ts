/** Keeps a review in Netlify Blobs. */
import type { Store } from '@netlify/blobs'
import type { ReviewStore } from '@/store'

/** The blobs have to be read with "strong" consistency. */
export const blobStore = (
  blobs: Pick<Store, 'getWithMetadata' | 'set' | 'list' | 'delete'>
): ReviewStore => ({
  async get(key) {
    const found = await blobs.getWithMetadata(key, { type: 'arrayBuffer' })
    if (!found) return undefined
    if (!found.etag) throw new Error(`Netlify gave no mark for ${key}`)
    return { value: new Uint8Array(found.data), mark: found.etag }
  },
  async set(key, value, mark) {
    const { modified } = await blobs.set(
      key,
      new Uint8Array(value).buffer,
      mark === null ? { onlyIfNew: true } : { onlyIfMatch: mark }
    )
    return modified
  },
  async list(prefix) {
    return (await blobs.list({ prefix })).blobs.map(({ key }) => key)
  },
  delete: (key) => blobs.delete(key),
})
