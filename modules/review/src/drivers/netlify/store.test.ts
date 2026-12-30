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

// The server for tests lets several be the first, so "checkStore" asks the real one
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
