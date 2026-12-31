import { beforeEach, expect, it, vi } from 'vitest'
import { hashOf, randomKey } from '@/store'

const ORIGIN = 'https://review.test'
const KEY = randomKey()
const blobs = {
  getWithMetadata: async () => null,
  list: async () => ({ blobs: [{ key: 'now' }] }),
}
let hasStore: boolean
vi.mock('@netlify/blobs', () => ({
  getStore: () => {
    if (!hasStore) throw new Error('There is no store')
    return blobs
  },
}))
vi.stubGlobal('videocontrolReview', {
  ...{ gate: 'g', keyHash: await hashOf(KEY), ways: ['google'] },
  door: { 'index.html': btoa('the door') },
})
beforeEach(() => {
  hasStore = true
})

async function ask(path: string, headers: HeadersInit = {}) {
  const passed: Request[] = []
  const edge = await import('@/drivers/netlify/edge')
  const answer = await edge.default(
    new Request(`${ORIGIN}${path}`, { headers }),
    {
      next: async (request) => {
        passed.push(request)
        return new Response('from Netlify')
      },
    }
  )
  return { passed, status: answer.status, text: await answer.text() }
}

it('can be read where there is no store, as Netlify does first', async () => {
  hasStore = false
  vi.resetModules()
  const { config } = await import('@/drivers/netlify/edge')
  expect(config).toEqual({ path: '/*' })
})

it('shows a stranger the door, and passes nothing on', async () => {
  expect(await ask('/')).toEqual({ passed: [], status: 401, text: 'the door' })
  for (const path of [
    ...['/store?prefix=', '/robots.txt', '/.netlify/identity/settings'],
    ...['/.netlify/identity/signup', '/anything/'],
  ])
    expect(await ask(path)).toMatchObject({ passed: [], status: 401 })
})

it('answers the commands, and tells nobody else the key', async () => {
  const headers = { authorization: `Bearer ${KEY}` }
  expect(await ask('/store?prefix=', headers)).toMatchObject({
    text: '["now"]',
  })
  const { passed, text } = await ask('/.netlify/identity/settings', headers)
  expect(text).toBe('from Netlify')
  expect(passed).toHaveLength(1)
  expect([...passed[0].headers.values()].join()).not.toContain(KEY)
})
