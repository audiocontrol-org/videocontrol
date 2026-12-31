import { describe, expect, it } from 'vitest'
import { partOf } from '@/answers'
import { createGate, type Login, type ReviewPlace } from '@/gate'
import { DIRECTOR } from '@/drivers/director'
import { EMPTY } from '@/view.fakes'

const BYTES = new TextEncoder().encode('0123456789')

const file = (bytes = BYTES) => ({
  size: bytes.length,
  read: (part = { first: 0, last: bytes.length - 1 }) =>
    new Blob([bytes.slice(part.first, part.last + 1)]).stream(),
})
const place: ReviewPlace = {
  review: async () => EMPTY,
  comments: async () => [],
  pressed: async () => [],
  takes: { add: async () => 'kept', record: async () => true },
  file: async (id, edition) =>
    edition === null && ['video.mp4', 'notes.xyz'].includes(id)
      ? file()
      : undefined,
  page: async (name) =>
    ['index.html', 'page.js'].includes(name) ? file() : undefined,
}
const director: Login = {
  whoIs: async () => DIRECTOR,
}
const nobody: Login = { whoIs: async () => undefined }

const ask = (path: string, init: RequestInit = {}, login = director) =>
  createGate({ login, place })(
    new Request(`http://review.test${path}`, init),
    '127.0.0.1:50000'
  )
const EVERYTHING = [
  ...[
    '/',
    '/scrapbook',
    '/foundations',
    '/archive',
    '/responses',
    '/page/page.js',
    '/review.json',
  ],
  ...['/file/video.mp4', '/nothing'],
]

describe('the gate', () => {
  it('gives nothing to somebody who is not known', async () => {
    for (const path of EVERYTHING) {
      const response = await ask(path, {}, nobody)
      expect(response.status).toBe(401)
      expect(await response.text()).toBe('Log in first')
    }
  })

  it('gives nothing while the login does not work', async () => {
    const broken: Login = { whoIs: () => Promise.reject(new Error('secret')) }
    for (const path of EVERYTHING) {
      const response = await ask(path, {}, broken)
      expect(response.status).toBe(503)
      expect(await response.text()).not.toContain('secret')
    }
  })

  it('gives the review, its pages and its files to somebody who is', async () => {
    expect(await (await ask('/review.json')).json()).toMatchObject({
      title: 'Paper Boat',
    })
    for (const [path, type] of [
      ['/', 'text/html; charset=utf-8'],
      ['/foundations', 'text/html; charset=utf-8'],
      ['/page/page.js', 'text/javascript; charset=utf-8'],
      ['/file/video.mp4', 'video/mp4'],
    ]) {
      const response = await ask(path)
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toBe(type)
      expect(await response.text()).toBe('0123456789')
    }
  })

  it('knows files only by what the review calls them', async () => {
    for (const path of [
      ...['/file/', '/file/other.mp4', '/file/../page/page.js2'],
      ...['/file/..%2Fvideo.mp4', '/file/%2Fetc%2Fhosts', '/file/a/video.mp4'],
      ...['/page/video.mp4', '/elsewhere'],
    ])
      expect((await ask(path)).status).toBe(404)
  })

  it('changes nothing', async () => {
    for (const method of ['POST', 'PUT', 'DELETE'])
      expect((await ask('/review.json', { method })).status).toBe(405)
  })

  it('lets nobody keep a copy or show it in another page', async () => {
    for (const path of EVERYTHING) {
      const { headers } = await ask(path)
      expect(headers.get('cache-control')).toBe('no-store')
      expect(headers.get('content-security-policy')).toContain(
        "frame-ancestors 'none'"
      )
    }
  })

  it('gives out no page among the files of the review', async () => {
    const found = { ...place, file: async () => file() }
    const gate = createGate({ login: director, place: found })
    for (const name of ['a.html', 'a.js', 'a.css'])
      expect(
        (
          await gate(
            new Request(`http://review.test/file/${name}`),
            '127.0.0.1:50000'
          )
        ).status
      ).toBe(500)
  })

  it('takes nothing where nobody can write, and says if nothing is shown', async () => {
    const { takes: _, ...rest } = place
    const gate = createGate({
      login: director,
      place: { ...rest, review: async () => undefined },
    })
    for (const path of ['/comments', '/decisions']) {
      const headers = { origin: 'http://review.test' }
      const sent = new Request(`http://review.test${path}`, {
        ...{ method: 'POST', headers, body: '{}' },
      })
      expect((await gate(sent, '')).status).toBe(405)
    }
    const shown = await gate(new Request('http://review.test/review.json'), '')
    expect(shown.status).toBe(404)
  })

  it('says what is wrong with the files of the review', async () => {
    const response = await ask('/file/notes.xyz')
    expect(response.status).toBe(500)
    expect(await response.text()).toContain('notes.xyz')
  })
})

describe('a part of a file', () => {
  const part = async (range: string, method = 'GET') => {
    const response = await ask('/file/video.mp4', {
      ...{ method, headers: { range } },
    })
    return {
      status: response.status,
      range: response.headers.get('content-range'),
      length: response.headers.get('content-length'),
      text: await response.text(),
    }
  }

  it('is what a player asks for', async () => {
    expect(await part('bytes=2-4')).toEqual({
      ...{ status: 206, range: 'bytes 2-4/10', length: '3', text: '234' },
    })
    expect(await part('bytes=8-')).toMatchObject({ text: '89' })
    expect(await part('bytes=-3')).toMatchObject({ text: '789' })
    expect(await part('bytes=8-99')).toMatchObject({
      ...{ range: 'bytes 8-9/10', text: '89' },
    })
    expect(await part('bytes=0-1', 'HEAD')).toMatchObject({
      ...{ status: 206, length: '2', text: '' },
    })
  })

  it('is refused if it is not there', async () => {
    expect(await part('bytes=10-')).toMatchObject({
      ...{ status: 416, range: 'bytes */10', text: '' },
    })
    expect(partOf('bytes=-0', 10)).toBeNull()
  })

  it('ends with the piece in which it begins, if there are pieces', async () => {
    const inPieces = { ...place, file: async () => ({ ...file(), piece: 4 }) }
    const gate = createGate({ login: director, place: inPieces })
    const text = async (range?: string) => {
      const headers = range === undefined ? undefined : { range }
      const url = 'http://review.test/file/video.mp4'
      const answer = await gate(new Request(url, { headers }), '')
      return [answer.headers.get('content-range'), await answer.text()]
    }
    expect(await text('bytes=0-')).toEqual(['bytes 0-3/10', '0123'])
    expect(await text('bytes=2-9')).toEqual(['bytes 2-3/10', '23'])
    expect(await text('bytes=4-5')).toEqual(['bytes 4-5/10', '45'])
    expect(await text('bytes=8-')).toEqual(['bytes 8-9/10', '89'])
    expect(await text()).toEqual([null, '0123456789'])
  })

  it('is the whole file if it is asked for in another way', async () => {
    for (const range of ['bytes=0-1,4-5', 'bytes=-', 'pages=1-2'])
      expect(await part(range)).toMatchObject({ status: 200, length: '10' })
  })
})
