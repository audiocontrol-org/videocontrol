import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getStore } from '@netlify/blobs'
import { BlobsServer } from '@netlify/blobs/server'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { blobStore } from '@/drivers/netlify/store'

const directory = mkdtempSync(join(tmpdir(), 'blobs-'))
const server = new BlobsServer({ directory, token: 'made-up' })
let port: number
beforeAll(async () => {
  port = (await server.start()).port
})
afterAll(async () => {
  await server.stop()
  rmSync(directory, { recursive: true })
})

const never = () => Promise.reject(new Error('Not needed here'))

// The server for tests lets several be the first, so "checkStore" asks the real one
it('tells what is gone from what went wrong', async () => {
  const failing = (there: boolean) =>
    blobStore({
      ...{ getWithMetadata: never, list: never, delete: never },
      set: async () => {
        throw new Error('internal error (404 status code)')
      },
      getMetadata: async () => (there ? { etag: 'x', metadata: {} } : null),
    })
  const value = Uint8Array.of(1)
  expect(await failing(false).set('a', value, 'x')).toBe(false)
  await expect(failing(true).set('a', value, 'x')).rejects.toThrow('404')
  await expect(failing(false).set('a', value, null)).rejects.toThrow('404')
})

it('writes only what is new or was seen', async () => {
  const at = `http://localhost:${port}`
  const store = blobStore(
    getStore({
      ...{ name: 'review', siteID: 'made-up', token: 'made-up' },
      ...{ edgeURL: at, uncachedEdgeURL: at, consistency: 'strong' },
    })
  )
  const [one, two] = [Uint8Array.of(0, 255, 1), Uint8Array.of(2)]
  expect(await store.get('a/b')).toBeUndefined()
  expect(await store.set('a/b', one, null)).toBe(true)
  expect(await store.set('a/b', two, null)).toBe(false)
  const seen = await store.get('a/b')
  expect(seen?.value).toEqual(one)
  expect(await store.set('a/b', two, 'another')).toBe(false)
  expect(await store.set('a/b', two, seen?.mark ?? '')).toBe(true)
  expect((await store.get('a/b'))?.value).toEqual(two)
  expect(await store.set('a/b', one, seen?.mark ?? '')).toBe(false)
  await store.set('ab', one, null)
  expect(await store.list('a/')).toEqual(['a/b'])
  await store.delete('a/b')
  expect(await store.list('')).toEqual(['ab'])
})
