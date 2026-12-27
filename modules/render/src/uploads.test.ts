import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { startUploads, type Uploads } from '@/uploads'

const PAGE = 'http://127.0.0.1:1234'

describe('startUploads', () => {
  let uploads: Uploads
  beforeEach(async () => {
    uploads = await startUploads(PAGE)
  })
  afterEach(() => uploads.close())

  const post = (url: string, bytes: number[]) =>
    fetch(url, { method: 'POST', body: Uint8Array.from(bytes) })

  it('gives back each picture once', async () => {
    const answer = await post(uploads.urlFor(1), [1, 2, 3])
    await post(uploads.urlFor(2), [4, 5, 6])
    expect(answer.ok).toBe(true)
    expect(answer.headers.get('Access-Control-Allow-Origin')).toBe(PAGE)
    expect([...uploads.take(2, 3)]).toEqual([4, 5, 6])
    expect([...uploads.take(1, 3)]).toEqual([1, 2, 3])
    expect(() => uploads.take(1, 3)).toThrow('0 bytes for a picture of 3')
  })

  it('refuses a picture of another length', async () => {
    await post(uploads.urlFor(1), [1, 2])
    expect(() => uploads.take(1, 3)).toThrow('2 bytes for a picture of 3')
  })

  it('refuses a post without the token', async () => {
    const { origin, pathname } = new URL(uploads.urlFor(1))
    const wrong = pathname.replace(/^\/.{4}/, '/xxxx')
    for (const path of ['/', '/1', wrong]) {
      expect((await post(origin + path, [1])).status).toBe(403)
    }
  })

  it('listens on this computer only, at an address nobody can guess', async () => {
    const other = await startUploads(PAGE)
    const [first, second] = [uploads, other].map((u) => new URL(u.urlFor(1)))
    await other.close()
    expect(first.hostname).toBe('127.0.0.1')
    expect(first.pathname).toMatch(/^\/[0-9a-f]{64}\/1$/)
    expect(first.pathname).not.toBe(second.pathname)
  })
})
