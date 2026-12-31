/** Keeps a review in Netlify Blobs. */
import type { ReviewStore } from '@/store'

/** What is used of the library "@netlify/blobs". */
interface Blobs {
  getWithMetadata(
    key: string,
    options: { type: 'arrayBuffer' }
  ): Promise<{ data: ArrayBuffer; etag?: string } | null>
  getMetadata(key: string): Promise<object | null>
  set(
    key: string,
    value: ArrayBuffer,
    condition: { onlyIfNew: true } | { onlyIfMatch: string }
  ): Promise<{ modified: boolean }>
  list(options: { prefix: string }): Promise<{ blobs: { key: string }[] }>
  delete(key: string): Promise<void>
}

/** The blobs have to be read with "strong" consistency. */
export const blobStore = (blobs: Blobs): ReviewStore => ({
  async get(key) {
    const found = await blobs.getWithMetadata(key, { type: 'arrayBuffer' })
    if (!found) return undefined
    if (!found.etag) throw new Error(`Netlify gave no mark for ${key}`)
    return { value: new Uint8Array(found.data), mark: found.etag }
  },
  async set(key, value, mark) {
    const body = new Uint8Array(value).buffer
    if (mark === null) {
      return (await blobs.set(key, body, { onlyIfNew: true })).modified
    }
    try {
      return (await blobs.set(key, body, { onlyIfMatch: mark })).modified
    } catch (error) {
      // Netlify calls it an error if the entry is gone
      if ((await blobs.getMetadata(key)) === null) return false
      throw error
    }
  },
  async list(prefix) {
    return (await blobs.list({ prefix })).blobs.map(({ key }) => key)
  },
  delete: (key) => blobs.delete(key),
})
