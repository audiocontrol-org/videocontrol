import { request } from 'node:http'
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
    const [one, two] = [uploads.expect(3), uploads.expect(3)]
    const answer = await post(one, [1, 2, 3])
    await post(two, [4, 5, 6])
    expect(answer.ok).toBe(true)
    expect(answer.headers.get('Access-Control-Allow-Origin')).toBe(PAGE)
    expect([...uploads.take(two)]).toEqual([4, 5, 6])
    expect([...uploads.take(one)]).toEqual([1, 2, 3])
    expect(() => uploads.take(one)).toThrow('No picture was expected')
  })

  it('refuses a picture that is too short, and one that never came', async () => {
    const [short, none] = [uploads.expect(3), uploads.expect(3)]
    await post(short, [1, 2])
    expect(() => uploads.take(short)).toThrow('2 bytes for a picture of 3')
    expect(() => uploads.take(none)).toThrow('0 bytes for a picture of 3')
  })

  it('stops an upload that is longer than the picture, before its end', async () => {
    const url = uploads.expect(3)
    // It never ends by itself
    const upload = request(url, { method: 'POST' })
    const status = new Promise((resolve, reject) => {
      upload.on('response', (response) => resolve(response.statusCode))
      upload.on('error', reject)
    })
    const closed = new Promise<void>((resolve) => upload.on('close', resolve))
    upload.write(Buffer.alloc(4))
    expect(await status).toBe(413)
    await closed
    expect(() => uploads.take(url)).toThrow('0 bytes for a picture of 3')
  })

  it('refuses a post to any other address, and a second one', async () => {
    const url = uploads.expect(1)
    const { origin, pathname } = new URL(url)
    const wrong = pathname.replace(/^\/.{4}/, '/xxxx')
    for (const path of ['/', '/1', wrong]) {
      expect((await post(origin + path, [1])).status).toBe(403)
    }
    await post(url, [1])
    expect((await post(url, [2])).status).toBe(403)
    expect([...uploads.take(url)]).toEqual([1])
  })

  it('listens on this computer only, at addresses nobody can guess', () => {
    const [first, second] = [uploads.expect(1), uploads.expect(1)]
    expect(new URL(first).hostname).toBe('127.0.0.1')
    expect(new URL(first).pathname).toMatch(/^\/[0-9a-f]{64}$/)
    expect(first).not.toBe(second)
  })
})
