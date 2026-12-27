import { mkdirSync } from 'node:fs'
import { get, type OutgoingHttpHeaders } from 'node:http'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createSceneFolder, type SceneFolder } from '@/e2e/helpers/scenes'
import { fileUrl, modulePath } from '@/fileUrl'
import { startServer, type SceneServer } from '@/server'

interface Answer {
  status?: number
  allowed?: string
  text: string
}

/** Unlike fetch, this can ask with any host and origin. */
const ask = (url: string, headers: OutgoingHttpHeaders = {}) =>
  new Promise<Answer>((resolve, reject) => {
    get(url, { headers }, (response) => {
      let text = ''
      response.on('data', (data) => (text += String(data)))
      response.on('end', () =>
        resolve({
          status: response.statusCode,
          allowed: response.headers['access-control-allow-origin'],
          text,
        })
      )
    }).on('error', reject)
  })

describe('the server of a scene', () => {
  let folder: SceneFolder
  let server: SceneServer
  /** One address of each kind: a file of the scene, a module, and the page. */
  let addresses: string[]

  beforeAll(async () => {
    folder = createSceneFolder()
    folder.write('secret', 'export const secret = 1')
    const scene = folder.change(
      'scene',
      `{ files: { sound: 'scene.ts', words: 'gone.json', fonts: {}, images: {} } }`
    )
    server = await startServer(scene)
    addresses = [
      server.origin + fileUrl('scene.ts'),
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
      for (const headers of [{}, { Origin: server.origin }]) {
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
    { Host: 'example.org' },
    { Host: 'localhost:5173' },
  ])('refuses a request with %o', async (headers) => {
    for (const address of addresses) {
      const { status, allowed } = await ask(address, headers)
      expect(status, address).toBe(403)
      expect(allowed, address).toBeUndefined()
    }
  })

  it('gives only the files that the scene lists', async () => {
    const unlisted = ['secret.ts', './scene.ts', '../../../package.json']
    for (const path of unlisted) {
      const { status, text } = await ask(server.origin + fileUrl(path))
      expect(status).toBe(404)
      expect(text).toBe(`The file "${path}" is not in the files of the scene`)
    }
    const { text } = await ask(server.origin + fileUrl('gone.json'))
    expect(text).toContain('The file "gone.json" of the scene is missing')
  })

  it.each(['a #1', 'why?'])(
    'refuses the folder "%s" and says so',
    async (name) => {
      const place = join(folder.path, name)
      mkdirSync(place)
      const file = folder.change(`${name}/scene`, '{}')
      await expect(startServer(file)).rejects.toThrow(
        `The path "${file}" must not contain "#" or "?"`
      )
    }
  )
})
