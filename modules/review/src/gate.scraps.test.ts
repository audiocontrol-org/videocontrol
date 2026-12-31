import { beforeEach, expect, it } from 'vitest'
import { comment, KEY, MIKA, ROBIN, SAM } from '@/comments.fakes'
import { createGate, type ReviewPlace } from '@/gate'
import { HIDDEN, SHOWN, WITH_SCRAPS } from '@/scraps.fakes'
import type { Account, Comment } from '@/view'

let kept: Comment[]
beforeEach(() => {
  kept = []
})
const BYTES = new Uint8Array(10)
const place: ReviewPlace = {
  review: async () => WITH_SCRAPS,
  comments: async () => kept,
  pressed: async () => [],
  takes: {
    add: async (one) => {
      kept = [...kept, { id: kept.length + 1, ...one }]
      return 'kept'
    },
    record: async () => true,
  },
  file: async (id) =>
    [...SHOWN, ...HIDDEN].includes(id)
      ? { size: BYTES.length, read: () => new Blob([BYTES]).stream() }
      : undefined,
  page: async () => undefined,
}
const ask = (who: Account, path: string, init: RequestInit = {}) =>
  createGate({ login: { whoIs: async () => who }, place })(
    new Request(`http://review.test${path}`, init),
    ''
  )
const about = (scrap: string) => ({ type: 'scrap', scrap }) as const
const write = (who: Account, scrap: string) =>
  ask(who, '/comments', {
    method: 'POST',
    headers: { origin: 'http://review.test' },
    body: JSON.stringify({
      ...{ about: about(scrap), kind: 'like', option: null, text: '' },
      ...{ version: null, edition: null, key: KEY },
    }),
  })

it('answers for the file of a hidden scrap as for none', async () => {
  const told = async (response: Response) => [
    response.status,
    [...response.headers],
    await response.text(),
  ]
  for (const headers of [new Headers(), new Headers({ range: 'bytes=0-3' })])
    for (const method of ['GET', 'HEAD']) {
      const init = { method, headers }
      const none = await told(await ask(SAM, '/file/scrap-none.mp4', init))
      expect(none[0]).toBe(404)
      for (const id of HIDDEN) {
        expect(await told(await ask(SAM, `/file/${id}`, init))).toEqual(none)
        expect(await told(await ask(SAM, `/file/e/${id}`, init))).toEqual(none)
        expect((await ask(ROBIN, `/file/${id}`, init)).status).not.toBe(404)
      }
      for (const id of SHOWN)
        expect((await ask(SAM, `/file/${id}`, init)).status).not.toBe(404)
    }
})

it('names no hidden scrap to a guest, also not through comments', async () => {
  kept = [
    comment(1, ROBIN, about('secret'), { text: 'Too soon' }),
    comment(2, ROBIN, about('boat')),
    // From when it was shown
    comment(3, SAM, about('secret'), { text: 'I like it' }),
  ]
  const shown = await (await ask(MIKA, '/review.json')).text()
  expect(shown).not.toMatch(/secret|hush|lost/i)
  expect(JSON.parse(shown).hidden).toEqual([
    { about: about('boat'), names: ['Robin'] },
  ])
  const own = await (await ask(SAM, '/review.json')).json()
  expect(own.comments.map(({ id }: Comment) => id)).toEqual([3])
  const all = await (await ask(ROBIN, '/review.json')).json()
  expect(all.comments).toHaveLength(3)
})

it('takes a comment only on a scrap that its writer sees', async () => {
  const none = await write(SAM, 'none')
  const hidden = await write(SAM, 'secret')
  expect([none.status, hidden.status]).toEqual([409, 409])
  expect(await hidden.text()).toBe(await none.text())
  expect(kept).toEqual([])
  const taken = await write(SAM, 'boat')
  expect(taken.status).toBe(200)
  expect(await taken.text()).not.toContain('secret')
  expect((await write(ROBIN, 'secret')).status).toBe(200)
  expect(kept.map((one) => one.about)).toEqual([about('boat'), about('secret')])
})
