import { mkdirSync } from 'node:fs'
import { request, type OutgoingHttpHeaders } from 'node:http'
import { join, relative } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  createAnimationFolder,
  type AnimationFolder,
} from '@/e2e/helpers/animations'
import { fileUrl, modulePath } from '@/fileUrl'
import { PREVIEW_PAGE } from '@/previewPage'
import { CHANGES_ROUTE, ERROR_ROUTE, FILES_ROUTE } from '@/previewRoutes'
import { EXPORT_PAGE, startServer, type AnimationServer } from '@/server'

interface Answer {
  status?: number
  allowed?: string
  text: string
}

/** Unlike fetch, this can ask with any host and origin. */
const ask = (
  url: string,
  headers: OutgoingHttpHeaders = {},
  method = 'GET',
  body = ''
) =>
  new Promise<Answer>((resolve, reject) => {
    request(url, { headers, method }, (response) => {
      let text = ''
      response.on('data', (data) => (text += String(data)))
      response.on('end', () =>
        resolve({
          status: response.statusCode,
          allowed: response.headers['access-control-allow-origin'],
          text,
        })
      )
    })
      .on('error', reject)
      .end(body)
  })

const FILES = {
  sound: 'animation.ts',
  words: 'gone.json',
  fonts: {},
  images: {},
}

describe('the server of an animation', () => {
  let folder: AnimationFolder
  let server: AnimationServer
  /** One address of each kind: a file of the animation, a module, and the page. */
  let addresses: string[]

  beforeAll(async () => {
    folder = createAnimationFolder()
    folder.write('secret', 'export const secret = 1')
    server = await startServer(folder.change('animation', '{}'), EXPORT_PAGE)
    server.allowFiles(FILES)
    addresses = [
      server.origin + fileUrl('animation.ts'),
      server.origin + modulePath(join(folder.path, 'secret.ts')),
      server.pageUrl,
    ]
  })
  afterAll(async () => {
    await server.close()
    folder.remove()
  })

  it('answers its own page, and lets no other one read that', async () => {
    for (const address of addresses) {
      for (const headers of [
        {},
        { Origin: server.origin },
        { 'Sec-Fetch-Site': 'same-origin' },
        // An address that the user has typed
        { 'Sec-Fetch-Site': 'none' },
      ]) {
        const { status, allowed } = await ask(address, headers)
        expect(status, address).toBe(200)
        expect(allowed, address).toBeUndefined()
      }
    }
  })

  it.each([
    { Origin: 'http://localhost:5173' },
    { Origin: 'http://127.0.0.1:1' },
    { Origin: 'https://example.org' },
    { Origin: 'null' },
    { 'Sec-Fetch-Site': 'cross-site' },
    { 'Sec-Fetch-Site': 'same-site' },
    { Host: 'example.org' },
    { Host: 'localhost:5173' },
  ])('refuses a request with %o', async (headers) => {
    for (const address of addresses) {
      const { status, allowed } = await ask(address, headers)
      expect(status, address).toBe(403)
      expect(allowed, address).toBeUndefined()
    }
  })

  it('gives no file before it has the list, and then those of the last', async () => {
    const fresh = await startServer(
      join(folder.path, 'animation.ts'),
      EXPORT_PAGE
    )
    const statusOf = async (path: string) =>
      (await ask(fresh.origin + fileUrl(path))).status
    try {
      expect(await statusOf('animation.ts')).toBe(404)
      fresh.allowFiles(FILES)
      expect(await statusOf('animation.ts')).toBe(200)
      fresh.allowFiles({ ...FILES, sound: 'secret.ts' })
      expect(await statusOf('animation.ts')).toBe(404)
      expect(await statusOf('secret.ts')).toBe(200)
    } finally {
      await fresh.close()
    }
  })

  it.each(['', '?file=animation.ts', '/?file=animation.ts'])(
    'starts no editor for "/__open-in-editor%s"',
    async (rest) => {
      const answer = await ask(`${server.origin}/__open-in-editor${rest}`)
      expect(answer).toEqual({ status: 404, allowed: undefined, text: '' })
    }
  )

  it('closes also while Vite works on something that never ends', async () => {
    let asked = false
    const fresh = await startServer(join(folder.path, 'animation.ts'), {
      ...EXPORT_PAGE,
      createPlugin: () => ({
        name: 'stuck',
        transform() {
          asked = true
          return new Promise<never>(() => undefined)
        },
      }),
    })
    const answer = ask(
      fresh.origin + modulePath(join(folder.path, 'secret.ts'))
    )
    const failed = expect(answer).rejects.toThrow()
    await vi.waitUntil(() => asked)
    await fresh.close()
    await failed
  })

  it('gives a file beside the folder of the animation, if it is listed', async () => {
    const beside = createAnimationFolder()
    beside.write('shared', 'export const shared = 1')
    const fresh = await startServer(
      join(folder.path, 'animation.ts'),
      EXPORT_PAGE
    )
    const path = relative(folder.path, join(beside.path, 'shared.ts'))
    try {
      fresh.allowFiles({ ...FILES, sound: path })
      const { status, text } = await ask(fresh.origin + fileUrl(path))
      expect(status).toBe(200)
      expect(text).toBe('export const shared = 1')
    } finally {
      await fresh.close()
      beside.remove()
    }
  })

  it('gives only the files that the animation lists', async () => {
    const unlisted = ['secret.ts', './animation.ts', '../../../package.json']
    for (const path of unlisted) {
      const { status, text } = await ask(server.origin + fileUrl(path))
      expect(status).toBe(404)
      expect(text).toBe(
        `The file "${path}" is not in the files of the animation`
      )
    }
    const { text } = await ask(server.origin + fileUrl('gone.json'))
    expect(text).toContain('The file "gone.json" of the animation is missing')
  })

  it.each(['a #1', 'why?'])(
    'refuses the folder "%s" and says so',
    async (name) => {
      const place = join(folder.path, name)
      mkdirSync(place)
      const file = folder.change(`${name}/animation`, '{}')
      await expect(startServer(file, EXPORT_PAGE)).rejects.toThrow(
        `The path "${file}" must not contain "#" or "?"`
      )
    }
  )
})

describe('the server of a preview', () => {
  let folder: AnimationFolder
  let server: AnimationServer

  beforeAll(async () => {
    folder = createAnimationFolder()
    folder.write('secret', 'export const secret = 1')
    server = await startServer(folder.change('animation', '{}'), PREVIEW_PAGE)
  })
  afterAll(async () => {
    await server.close()
    folder.remove()
  })

  const post = (route: string, headers: OutgoingHttpHeaders, body: string) =>
    ask(server.origin + route, headers, 'POST', body)
  const list = (sound: string) => JSON.stringify({ ...FILES, sound })
  const canLoad = async (path: string) =>
    (await ask(server.origin + fileUrl(path))).status === 200

  it('takes the list of files only from its own page', async () => {
    for (const headers of [
      {},
      { 'Sec-Fetch-Site': 'same-origin' },
      { Origin: 'http://127.0.0.1:1' },
      { Origin: 'null' },
      { Origin: server.origin, 'Sec-Fetch-Site': 'cross-site' },
      { Origin: server.origin, Host: 'example.org' },
    ]) {
      for (const route of [FILES_ROUTE, ERROR_ROUTE]) {
        const { status } = await post(route, headers, list('secret.ts'))
        expect(status).toBe(403)
      }
    }
    expect(await canLoad('secret.ts')).toBe(false)

    const own = { Origin: server.origin }
    expect((await post(FILES_ROUTE, own, list('secret.ts'))).status).toBe(200)
    expect(await canLoad('secret.ts')).toBe(true)
    expect((await post(FILES_ROUTE, own, list('animation.ts'))).status).toBe(
      200
    )
    expect(await canLoad('secret.ts')).toBe(false)
  })

  it('refuses a list that is none, a path from the root, and one too long', async () => {
    const own = { Origin: server.origin }
    for (const [body, message] of [
      ['{}', 'must be a sound, fonts and images'],
      [list('/etc/hosts'), 'must be relative to the folder'],
      ['x'.repeat(1_000_001), 'too long'],
    ]) {
      const { status, text } = await post(FILES_ROUTE, own, body)
      expect(status).toBe(400)
      expect(text).toContain(message)
    }
    expect(await canLoad('/etc/hosts')).toBe(false)
  })

  it('tells of changes only its own page', async () => {
    const { status } = await ask(server.origin + CHANGES_ROUTE, {
      Origin: 'https://example.org',
    })
    expect(status).toBe(403)
  })

  it('leads from the short address to the page', async () => {
    const answer = await fetch(`${server.origin}/`)
    expect(answer.url).toBe(server.pageUrl)
    expect(await answer.text()).toContain('id="slider"')
  })
})
