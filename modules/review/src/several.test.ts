/** Several videos at one place: nobody gets from one into another. */
import { WRITES } from '@/drivers/nothing'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { splitPath } from '@/address'
import { randomKey } from '@/hash'
import { proofOf, proven } from '@/login.fakes'
import {
  cookieFrom,
  fakeSite,
  GATE,
  showIn,
  type FakeSite,
} from '@/online.fakes'
import { admit, invite, remove } from '@/people'
import { putReview } from '@/put'
import { sectionOf } from '@/section'
import { begin } from '@/session'
import { shareFilm } from '@/share'
import { changeSite, closeSite } from '@/site'
import type { Sent } from '@/view'
import { EMPTY } from '@/view.fakes'

const folder = mkdtempSync(join(tmpdir(), 'several-'))
afterAll(() => rmSync(folder, { recursive: true }))

const SAM = 'sam@example.com'
const MIKA = 'mika@example.com'
/** The titles by the names. Two names begin alike. */
const TITLES = { boat: 'Paper Boat', 'boat-2': 'Second Boat', calm: 'Calm' }
type Name = keyof typeof TITLES
const NAMES: readonly Name[] = ['boat', 'boat-2', 'calm']

let site: FakeSite
let editions: Record<string, string>
const inside = (name: string) => sectionOf(site.store, name)
const add = (name: string, email = SAM, isDirector = false) =>
  invite(inside(name), { email, name: email.slice(0, 3), isDirector })
async function show(name: string, title: string): Promise<void> {
  const film = join(folder, name)
  writeFileSync(film, `the video of ${title}`)
  const edition = await putReview(inside(name), {
    review: { ...EMPTY, title },
    files: new Map([['video.mp4', film]]),
  })
  editions[name] = edition
  const now = { edition, before: null, takesComments: true }
  await showIn(site.store, name, now, 0, title)
}
beforeEach(async () => {
  site = fakeSite()
  editions = {}
  for (const name of NAMES) await show(name, TITLES[name])
  await add('boat')
  await add('boat-2')
  await add('calm', MIKA, true)
})

const enter = (email = SAM) =>
  site.post('/login', { proof: proofOf(proven(email)) })
const cookieOf = async (email = SAM) => ({
  cookie: cookieFrom(await enter(email)),
})
/** What an answer tells whoever gets it. */
async function told(path: string, init: RequestInit = {}) {
  const answer = await site.ask(path, init)
  return {
    status: answer.status,
    headers: Object.fromEntries(answer.headers),
    text: await answer.text(),
  }
}
const pathsOf = (name: string, edition = editions.calm) =>
  [
    ...['/', '/foundations', '/archive', '/responses', '/review.json'],
    ...['/page/index.html', '/file/video.mp4', '/nothing', '//', '/%'],
    `/file/${edition}/video.mp4`,
  ].map((path) => `/${name}${path}`)
const written = (edition: string): Sent => ({
  ...{ about: { type: 'video' }, kind: 'like', option: null, text: '' },
  ...{ version: null, edition, key: randomKey() },
})

describe('one login', () => {
  it('opens all videos that somebody is invited to, and no other', async () => {
    const headers = await cookieOf()
    for (const name of ['boat', 'boat-2'] as const) {
      const { status, text } = await told(`/${name}/review.json`, { headers })
      expect([status, JSON.parse(text).title]).toEqual([200, TITLES[name]])
      const film = await told(`/${name}/file/${editions[name]}/video.mp4`, {
        headers,
      })
      expect(film.text).toBe(`the video of ${TITLES[name]}`)
    }
    expect((await told('/calm/review.json', { headers })).status).toBe(401)
  })

  it('is not needed anew for an invitation that came later', async () => {
    const headers = await cookieOf()
    const see = async () =>
      (await told('/calm/review.json', { headers })).status
    expect(await see()).toBe(401)
    await add('calm')
    // Also if it finds it several times at the same moment
    expect(await Promise.all([see(), see()])).toEqual([200, 200])
    expect(await see()).toBe(200)
  })

  it('stays good for the others if somebody is removed from one', async () => {
    const headers = await cookieOf()
    await remove(inside('boat'), SAM)
    const see = async (name: string) =>
      (await told(`/${name}/review.json`, { headers })).status
    expect([await see('boat'), await see('boat-2')]).toEqual([401, 200])
  })

  it('opens nothing with an invitation that another account has', async () => {
    const headers = await cookieOf()
    const other = proven(SAM, { id: 'another' })
    const answer = await site.post('/login', { proof: proofOf(other) })
    expect(answer.status).toBe(403)
    // Each of two accounts was the first in one video
    await add('calm')
    const late = await site.post('/login', { proof: proofOf(other) })
    const theirs = { cookie: cookieFrom(late) }
    const see = async (name: string, who: HeadersInit) =>
      (await told(`/${name}/review.json`, { headers: who })).status
    expect(await see('calm', theirs)).toBe(200)
    expect(await see('boat', theirs)).toBe(401)
    expect(await see('calm', headers)).toBe(401)
  })

  it('opens nothing with the seat of somebody else', async () => {
    const seat = await admit(inside('boat'), proven(SAM))
    const cookie = await begin(site.store, proven(MIKA), { boat: seat ?? '' })
    const headers = { cookie: cookie.split(';')[0] }
    expect((await told('/calm/review.json', { headers })).status).toBe(200)
    expect((await told('/boat/review.json', { headers })).status).toBe(401)
  })

  it('works although the list of people of one video is broken', async () => {
    await inside('boat').set('people/x', new Uint8Array(3), null)
    const headers = await cookieOf()
    expect((await told('/boat-2/review.json', { headers })).status).toBe(200)
  })

  it('says that something is wrong if nothing else can be read', async () => {
    const headers = await cookieOf(MIKA)
    await inside('calm').set('people/x', new Uint8Array(3), null)
    expect((await enter(MIKA)).status).toBe(503)
    // Whoever is in already stays in
    expect((await told('/', { headers })).status).toBe(302)
  })

  it('writes nothing for somebody who is not invited anywhere', async () => {
    const before = await site.store.list('')
    expect((await enter('other@example.com')).status).toBe(403)
    expect(await site.store.list('')).toEqual(before)
  })
})

describe('nobody gets from one video into another', () => {
  it('and hears the same whether it is there or not', async () => {
    const invited = await cookieOf()
    for (const headers of [{}, invited, { ...invited, range: 'bytes=0-3' }])
      for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'DELETE']) {
        const there = pathsOf('calm')
        const nowhere = pathsOf('nowhere')
        for (const [index, path] of there.entries()) {
          const init = { headers, method }
          const answer = await told(path, init)
          expect([path, answer.status]).toEqual([path, 401])
          expect(answer).toEqual(await told(nowhere[index], init))
          expect(answer.text).not.toMatch(/calm/i)
        }
      }
  })

  it('and hears nothing of one that is broken', async () => {
    const headers = await cookieOf()
    for (const key of ['people/x', 'now']) {
      const entry = await inside('calm').get(key)
      await inside('calm').set(key, new Uint8Array(3), entry?.mark ?? null)
      const list = await told('/videos.json', { headers })
      expect(JSON.parse(list.text).videos).toHaveLength(2)
      expect((await told('/', { headers })).status).toBe(200)
      for (const init of [{}, { headers }])
        expect(await told('/calm/', init)).toEqual(
          await told('/nowhere/', init)
        )
    }
    // Whoever has been in may know that it is broken
    await inside('boat').set('people/x', new Uint8Array(3), null)
    const entry = await inside('boat').get('now')
    await inside('boat').set('now', new Uint8Array(3), entry?.mark ?? null)
    expect((await told('/boat/', { headers })).status).toBe(503)
  })

  it('by a name that is not there from the start', async () => {
    const headers = await cookieOf()
    // What every object has without being asked
    await show('constructor', 'Constructor')
    for (const name of ['constructor', 'valueof', 'nowhere'])
      expect((await told(`/${name}/review.json`, { headers })).status).toBe(401)
  })

  it('by the address of a file in the own one', async () => {
    const headers = await cookieOf()
    for (const path of [
      `/file/${editions.calm}/video.mp4`,
      `/file/..%2f..%2f..%2fcalm%2feditions%2f${editions.calm}/video.mp4`,
      `/page/..%2fvideos%2fcalm%2fnow`,
      `/..%2fcalm%2freview.json`,
    ]) {
      const { status, text } = await told(`/boat${path}`, { headers })
      expect(status).toBe(404)
      expect(text).toBe('There is nothing here')
    }
  })

  it('by writing', async () => {
    const headers = await cookieOf()
    const before = await site.store.list('videos/')
    for (const path of WRITES) {
      const body = written(editions.calm)
      expect((await site.post(`/calm${path}`, body, headers)).status).toBe(401)
    }
    const wrong = await site.post(
      '/boat/comments',
      written(editions.calm),
      headers
    )
    expect(wrong.status).toBe(409)
    expect(await site.store.list('videos/')).toEqual(before)
    const own = await site.post(
      '/boat/comments',
      written(editions.boat),
      headers
    )
    expect(own.status).toBe(200)
    expect(await site.store.list('videos/calm/comments/')).toEqual([])
    expect(await site.store.list('videos/boat/comments/')).toHaveLength(1)
  })

  it('by a link for friends', async () => {
    const path = join(folder, 'boat')
    const key = await shareFilm(inside('boat'), {
      ...{ path, title: 'Paper Boat', version: 'v', picture: undefined },
    })
    expect((await told(`/boat/watch/${key}`)).status).toBe(200)
    const elsewhere = await told(`/calm/watch/${key}`)
    expect(elsewhere.status).toBe(404)
    expect(elsewhere).toEqual(await told(`/nowhere/watch/${key}`))
    for (const file of ['', '/video.mp4'])
      expect((await told(`/watch/${key}${file}`)).status).toBe(401)
  })

  it('by an address that is written in an odd way', async () => {
    const headers = await cookieOf()
    for (const path of [
      ...['/calm%2Freview.json', '/%63alm/review.json', '/CALM/review.json'],
      ...['//calm/review.json', '/boat/../calm/review.json', '/calm;/x'],
      ...['/boat/%2e%2e/calm/review.json', '/_trial/review.json', '/_/'],
      ...['/calm%00/', '/ calm/', '/./calm/review.json', '/calm\\review.json'],
      ...['/names/calm', '/videos/calm/now', '/store', '/store?key=site', '/%'],
    ]) {
      const { status, text } = await told(path, { headers })
      expect([path, status]).toEqual([path, 401])
      expect(text).not.toMatch(/calm/i)
    }
  })

  it('leads each name to its page, whether it is there or not', async () => {
    for (const name of ['calm', 'nowhere', '_trial']) {
      const { status, headers } = await told(`/${name}?a=1`)
      expect([status, headers.location]).toEqual([302, `/${name}/?a=1`])
    }
  })
})

describe('the first page', () => {
  const first = async (headers: HeadersInit = {}) => {
    const { status, text, headers: got } = await told('/', { headers })
    return [status, got.location ?? text]
  }
  const list = async (headers: HeadersInit) => {
    const { status, text } = await told('/videos.json', { headers })
    return status === 200 ? JSON.parse(text).videos : status
  }

  it('is the login for a stranger', async () => {
    expect(await first()).toEqual([401, 'the door'])
    expect(await list({})).toBe(401)
  })

  it('leads to the only video, and lists several', async () => {
    expect(await first(await cookieOf(MIKA))).toEqual([302, '/calm/'])
    const headers = await cookieOf()
    expect(await first(headers)).toEqual([200, 'the list'])
    expect(await list(headers)).toEqual([
      { name: 'boat', title: 'Paper Boat', stage: EMPTY.stage },
      { name: 'boat-2', title: 'Second Boat', stage: EMPTY.stage },
    ])
  })

  it('says who somebody is, and not what the invitation has besides', async () => {
    const { text } = await told('/videos.json', { headers: await cookieOf() })
    const me = { name: 'sam', isDirector: false, isLoggedIn: true }
    expect(JSON.parse(text).me).toEqual(me)
    expect(text).not.toContain(SAM)
  })

  it('has only what is shown', async () => {
    const headers = await cookieOf()
    const nothing = { edition: null, before: null, takesComments: false }
    await showIn(site.store, 'boat', nothing, 1)
    expect(await first(headers)).toEqual([302, '/boat-2/'])
    await remove(inside('boat-2'), SAM)
    expect(await first(headers)).toEqual([401, 'the door'])
    expect(await list(headers)).toBe(401)
  })

  it('says as whom somebody is logged in, but not to others', async () => {
    const as = async (headers: HeadersInit) =>
      JSON.parse((await told('/ways.json', { headers })).text).as
    expect(await as(await cookieOf())).toBe(SAM)
    expect(await as({})).toBeUndefined()
  })
})

describe('while a new gate is tried', () => {
  const trial = '_trial-a'
  beforeEach(async () => {
    await show(trial, 'A trial')
    await add(trial)
  })
  const statusOf = async (path: string, headers: HeadersInit) =>
    (await told(path, { headers })).status

  it('it shows only what was made up, and then all but that', async () => {
    const headers = await cookieOf()
    expect(await statusOf('/boat/review.json', headers)).toBe(200)
    const closed = await told(`/${trial}/review.json`, { headers })
    expect(closed).toEqual(await told('/nowhere/review.json', { headers }))
    await changeSite(site.store, 1, { gate: GATE, isOpen: false })
    expect(await statusOf(`/${trial}/review.json`, headers)).toBe(200)
    for (const path of ['/', '/boat/', '/boat/review.json', '/videos.json'])
      expect(await statusOf(path, headers)).toBe(401)
    // The page to log in says that it does not work at the moment
    expect(await statusOf('/ways.json', headers)).toBe(503)
  })

  it('friends hear that they can try it again later', async () => {
    const path = join(folder, 'boat')
    const shared = { path, title: 'x', version: 'v', picture: undefined }
    const link = `/boat/watch/${await shareFilm(inside('boat'), shared)}`
    await changeSite(site.store, 1, { gate: GATE, isOpen: false })
    expect(await statusOf(link, {})).toBe(503)
    await closeSite(site.store)
    expect(await statusOf(link, {})).toBe(503)
  })
})

it('breaks off a video if the place is closed meanwhile', async () => {
  const headers = await cookieOf()
  const { PIECE } = await import('@/editions')
  const long = join(folder, 'long')
  writeFileSync(long, new Uint8Array(3 * PIECE))
  const edition = await putReview(inside('boat'), {
    ...{ review: EMPTY, files: new Map([['video.mp4', long]]) },
  })
  const now = { edition, before: null, takesComments: false }
  await showIn(site.store, 'boat', now, 1)
  const answer = await site.ask(`/boat/file/${edition}/video.mp4`, { headers })
  const reader = answer.body?.getReader()
  await reader?.read()
  await changeSite(site.store, 1, { gate: GATE, isOpen: false })
  await reader?.read()
  await expect(reader?.read()).rejects.toThrow('cannot be seen')
})

it('ends a session after 30 days, for all videos', async () => {
  const headers = await cookieOf()
  const clock = vi.spyOn(Date, 'now')
  try {
    clock.mockReturnValue(Date.parse('2100-01-01'))
    for (const name of NAMES)
      expect((await told(`/${name}/review.json`, { headers })).status).toBe(401)
  } finally {
    clock.mockRestore()
  }
})

it('takes only a whole name from an address', () => {
  expect(splitPath('/boat/file/a%2Fb')).toEqual({
    ...{ name: 'boat', rest: '/file/a%2Fb' },
  })
  expect(splitPath('/boat')).toEqual({ name: 'boat', rest: '' })
  expect(splitPath('/boat//x')).toEqual({ name: 'boat', rest: '//x' })
  for (const path of ['/', '//boat/', '//'])
    expect(splitPath(path)).toBeUndefined()
})
