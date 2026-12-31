import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { change, PIECE, withdraw } from '@/editions'
import { proofOf, proven } from '@/login.fakes'
import { createOnlineGate } from '@/online'
import { cookieFrom, fakeSite, fileOf, type FakeSite } from '@/online.fakes'
import { invite, peopleIn, remove } from '@/people'
import { putReview } from '@/put'
import { EMPTY } from '@/view.fakes'

const SAM = 'sam@example.com'
const folder = mkdtempSync(join(tmpdir(), 'online-'))
afterAll(() => rmSync(folder, { recursive: true }))
const film = join(folder, 'film')
writeFileSync(film, new Uint8Array(3 * PIECE).fill(7))

let site: FakeSite
let edition: string
beforeEach(async () => {
  site = fakeSite()
  edition = await putReview(site.store, {
    review: EMPTY,
    files: new Map([['video.mp4', film]]),
  })
  await site.show(edition, 0)
  await invite(site.store, { email: SAM, name: 'Sam', isDirector: false })
})

const enter = (who = proven(SAM)) =>
  site.post('/login', { proof: proofOf(who) })
async function sessionOf(who = proven(SAM)): Promise<{ cookie: string }> {
  const answer = await enter(who)
  expect(answer.status).toBe(200)
  return { cookie: cookieFrom(answer) }
}
const see = (headers: HeadersInit = {}, path = '/review.json') =>
  site.ask(path, { headers })
const video = () => `/file/${edition}/video.mp4`

/** All that only somebody who is in may have. */
async function expectNothing(headers: HeadersInit = {}): Promise<void> {
  for (const path of [
    ...['/', '/foundations', '/archive', '/responses', '/review.json'],
    ...['/page/index.html', video(), '/file/video.mp4', '/nothing'],
  ]) {
    const answer = await see(headers, path)
    expect([path, answer.status]).toEqual([path, 401])
    const text = await answer.text()
    // The film is made of nothing but this
    for (const secret of ['Paper Boat', 'review page', '\u0007'])
      expect(text).not.toContain(secret)
  }
}

describe('getting in', () => {
  it('needs an invitation', async () => {
    await expectNothing()
    const cookie = await sessionOf()
    expect(await (await see(cookie)).json()).toMatchObject({
      ...{ title: 'Paper Boat', edition },
      me: { name: 'Sam', isDirector: false, mayWrite: false, isLoggedIn: true },
    })
    expect(await (await see(cookie, '/')).text()).toBe('the review page')
    const part = await see({ ...cookie, range: 'bytes=5-' }, video())
    expect(part.headers.get('content-range')).toBe(
      `bytes 5-${PIECE - 1}/${3 * PIECE}`
    )
  })

  it('tells somebody who is not invited which address they used', async () => {
    const answer = await enter(proven('other@example.com'))
    expect(answer.status).toBe(403)
    expect(await answer.json()).toEqual({ notInvited: 'other@example.com' })
    expect(answer.headers.has('set-cookie')).toBe(false)
  })

  it('needs an address that is verified', async () => {
    const answer = await enter(proven(SAM, { emailVerified: false }))
    expect(answer.status).toBe(403)
    expect(answer.headers.has('set-cookie')).toBe(false)
  })

  it('does not mind how an address is written', async () => {
    await sessionOf(proven('Sam@Example.com', { id: '1' }))
  })

  it('ties an invitation to the first account', async () => {
    await sessionOf()
    // The address was given to somebody else
    expect((await enter(proven(SAM, { id: 'new' }))).status).toBe(403)
    // The same id from another service is another account
    expect((await enter(proven(SAM, { issuer: 'other' }))).status).toBe(403)
    // The same account under a new address
    await sessionOf(proven('sam@new.example', { id: `id of ${SAM}` }))
  })

  it('lets one of two accounts have an invitation', async () => {
    const both = await Promise.all([
      enter(proven(SAM, { id: '1' })),
      enter(proven(SAM, { id: '2' })),
    ])
    expect(both.map(({ status }) => status).sort()).toEqual([200, 403])
  })

  it('lets one person in twice at the same moment', async () => {
    const both = await Promise.all([enter(), enter()])
    expect(both.map(({ status }) => status)).toEqual([200, 200])
  })

  it('needs a proof that the service knows', async () => {
    for (const proof of ['', 'changed', proofOf(proven(SAM)).slice(1)])
      expect((await site.post('/login', { proof })).status).toBe(401)
    for (const body of [null, {}, { proof: 1 }, { proof: 'x', me: true }])
      expect((await site.post('/login', body)).status).toBe(400)
  })

  it('takes a login only from its own page', async () => {
    const body = { proof: proofOf(proven(SAM)) }
    const other = { origin: 'https://elsewhere.test' }
    expect((await site.post('/login', body, other)).status).toBe(403)
    const none = await site.ask('/login', {
      ...{ method: 'POST', body: JSON.stringify(body) },
    })
    expect(none.status).toBe(403)
    expect(await site.store.list('sessions/')).toEqual([])
  })

  it('makes only the one who was invited so the director', async () => {
    const robin = 'robin@example.com'
    await invite(site.store, { email: robin, name: 'Robin', isDirector: true })
    const me = async (who = proven(SAM)) =>
      (await (await see(await sessionOf(who))).json()).me.isDirector
    expect(await me()).toBe(false)
    expect(await me(proven(robin))).toBe(true)
  })
})

describe('a session', () => {
  it('is a cookie that scripts cannot read', async () => {
    const cookie = (await enter()).headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/^__Host-review=[^;]+; /)
    for (const rule of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/'])
      expect(cookie.split('; ')).toContain(rule)
  })

  it('is not in the store as it is', async () => {
    const { cookie } = await sessionOf()
    const key = cookie.split('.')[1]
    expect(key).toHaveLength(64)
    for (const name of await site.store.list('')) {
      const { value } = (await site.store.get(name)) ?? {}
      expect(
        name + new TextDecoder().decode(value?.slice(0, 5000))
      ).not.toContain(key)
    }
  })

  it('opens nothing if it is made up or changed', async () => {
    const { cookie } = await sessionOf()
    const [name, value] = cookie.split('=')
    const [person, key] = value.split('.')
    const wrong = `${key.startsWith('0') ? '1' : '0'}${key.slice(1)}`
    for (const made of [
      ...['', 'x', person, `${person}.`, `.${key}`, `${person}.${wrong}`],
      ...[`other.${key}`, `${person}.${key}0`, `../now.${key}`],
    ])
      await expectNothing({ cookie: `${name}=${made}` })
    await expectNothing({ cookie: `other=${value}` })
  })

  it('belongs to one person only', async () => {
    await invite(site.store, { email: 'm@e.st', name: 'M', isDirector: true })
    const mine = (await sessionOf()).cookie.split('=')[1]
    const theirs = (await sessionOf(proven('m@e.st'))).cookie.split('=')[1]
    const mixed = `${theirs.split('.')[0]}.${mine.split('.')[1]}`
    await expectNothing({ cookie: `__Host-review=${mixed}` })
  })

  it('ends when one logs out, and only from the page', async () => {
    const cookie = await sessionOf()
    const other = { ...cookie, origin: 'https://elsewhere.test' }
    expect((await site.post('/logout', {}, other)).status).toBe(403)
    expect((await see(cookie)).status).toBe(200)
    const answer = await site.post('/logout', {}, cookie)
    expect(answer.status).toBe(200)
    expect(answer.headers.get('set-cookie')).toContain('Max-Age=0')
    await expectNothing(cookie)
  })

  it('ends after 30 days', async () => {
    const cookie = await sessionOf()
    const day = 24 * 60 * 60 * 1000
    const start = Date.now()
    const clock = vi.spyOn(Date, 'now')
    try {
      clock.mockReturnValue(start + 29 * day)
      expect((await see(cookie)).status).toBe(200)
      clock.mockReturnValue(start + 31 * day)
      await expectNothing(cookie)
    } finally {
      clock.mockRestore()
    }
  })

  it('ends when everything is withdrawn, also for a later review', async () => {
    const cookie = await sessionOf()
    await withdraw(site.store)
    await expectNothing(cookie)
    await site.show(edition, 2)
    await expectNothing(cookie)
    await sessionOf()
  })

  it('ends at once for somebody who is removed, and does not come back', async () => {
    const cookie = await sessionOf()
    await remove(site.store, 'SAM@example.com')
    await expectNothing(cookie)
    await invite(site.store, { email: SAM, name: 'Sam', isDirector: false })
    await expectNothing(cookie)
    await sessionOf()
  })
})

describe('a long answer', () => {
  const start = async () => {
    const cookie = await sessionOf()
    const reader = (await see(cookie, video())).body?.getReader()
    expect((await reader?.read())?.value).toHaveLength(PIECE)
    return async () => {
      let length = PIECE
      for (;;) {
        const { value, done } = (await reader?.read()) ?? { done: true }
        if (done) return length
        length += value?.length ?? 0
      }
    }
  }

  it('goes on to the end', async () => {
    expect(await (await start())()).toBe(3 * PIECE)
  })

  it('breaks off if the person or the edition is gone', async () => {
    for (const end of [
      () => remove(site.store, SAM),
      () => withdraw(site.store),
    ]) {
      const goOn = await start()
      await end()
      await expect(goOn()).rejects.toThrow()
      await site.show(edition, 2)
      if ((await peopleIn(site.store)).length === 0)
        await invite(site.store, { email: SAM, name: 'S', isDirector: false })
    }
  })

  it('goes on if a new edition is shown meanwhile', async () => {
    const goOn = await start()
    await site.show('a new one', 1, edition)
    expect(await goOn()).toBe(3 * PIECE)
  })

  it('breaks off if another gate takes over', async () => {
    const goOn = await start()
    await change(site.store, 1, {
      ...{ edition, before: null, gate: 'gate-2', takesComments: false },
    })
    await expect(goOn()).rejects.toThrow()
  })

  it('breaks off once the edition is two behind', async () => {
    const goOn = await start()
    await site.show('a new one', 1, edition)
    await site.show('another', 2, 'a new one')
    await expect(goOn()).rejects.toThrow()
  })
})

describe('when something does not work', () => {
  it('gives out nothing without the store', async () => {
    const cookie = await sessionOf()
    site.store.answers = false
    for (const path of ['/', '/review.json', video(), '/ways.json']) {
      const answer = await see(cookie, path)
      expect(answer.status).toBe(503)
      expect(await answer.text()).not.toContain('secret')
    }
    expect((await enter()).status).toBe(503)
    expect(await (await see(cookie, '/')).text()).toBe('the door')
  })

  it('says nothing of what is wrong inside, also to somebody who is in', async () => {
    const cookie = await sessionOf()
    const { get } = site.store
    site.store.get = async (key) => {
      if (key.startsWith('editions/')) throw new Error('token=secret')
      return get(key)
    }
    for (const path of ['/review.json', video()]) {
      const answer = await see(cookie, path)
      expect(answer.status).toBe(500)
      expect(await answer.text()).not.toContain('secret')
    }
  })

  it('lets somebody log in anew whose session cannot be read', async () => {
    const cookie = await sessionOf()
    for (const key of await site.store.list('sessions/')) {
      const old = await site.store.get(key)
      const other = new TextEncoder().encode('{"another":"shape"}')
      await site.store.set(key, other, old?.mark ?? null)
    }
    const page = await see(cookie, '/')
    expect([page.status, await page.text()]).toEqual([503, 'the door'])
    expect((await see(cookie, '/ways.json')).status).toBe(200)
    const body = { proof: proofOf(proven(SAM)) }
    const answer = await site.post('/login', body, cookie)
    expect(answer.status).toBe(200)
    expect((await see({ cookie: cookieFrom(answer) })).status).toBe(200)
  })

  it('lets nobody in without the login service, and nobody out', async () => {
    const cookie = await sessionOf()
    site.service.answers = false
    const answer = await enter()
    expect(answer.status).toBe(503)
    expect(await answer.text()).not.toContain('secret')
    expect((await see(cookie)).status).toBe(200)
  })

  it('gives out nothing at a gate that is not the present one', async () => {
    const cookie = await sessionOf()
    const old = createOnlineGate({
      ...{ store: site.store, service: site.service, gate: 'gate-0' },
      page: async () => fileOf('the review page'),
      door: async () => fileOf('the door'),
    })
    const ask = (path: string, init: RequestInit = {}) =>
      old(
        new Request(`https://old.test${path}`, { headers: cookie, ...init }),
        ''
      )
    for (const path of ['/', '/page/index.html', '/review.json', video()]) {
      const answer = await ask(path)
      expect(answer.status).toBe(401)
      expect(await answer.text()).not.toContain('review page')
    }
    expect((await ask('/ways.json')).status).toBe(503)
    expect((await ask('/made-up/login?as=a@b.c')).status).toBe(503)
    const login = await ask('/login', {
      method: 'POST',
      headers: { origin: 'https://old.test' },
      body: JSON.stringify({ proof: proofOf(proven(SAM)) }),
    })
    expect(login.status).toBe(503)
  })
})

describe('what a stranger gets', () => {
  it('is the door and the ways to log in', async () => {
    expect(await (await see({}, '/')).text()).toBe('the door')
    expect(await (await see({}, '/door/door.js')).text()).toBe('the door')
    expect((await see({}, '/door/page.js')).status).toBe(404)
    expect(await (await see({}, '/ways.json')).json()).toEqual({
      ...{ ways: site.service.ways, proofIn: 'proof' },
    })
  })

  it('is of the login service only what is needed', async () => {
    const answered = vi.spyOn(site.service, 'answer')
    expect((await see({}, '/made-up/login?as=a@b.c')).status).toBe(302)
    expect(answered).toHaveBeenCalledTimes(1)
    for (const path of [
      ...['/made-up/signup', '/made-up/token', '/made-up/login/', '/made-up'],
      ...['//made-up/login', '/made-up//login', '/made-up/%6cogin'],
      ...['/MADE-UP/login', '/made-up/x/../login2'],
    ])
      expect((await see({}, path)).status).toBe(401)
    for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS'])
      expect((await site.ask('/made-up/login', { method })).status).not.toBe(
        302
      )
    expect(answered).toHaveBeenCalledTimes(1)
  })
})

it('takes no comments and no decisions, whoever sends them', async () => {
  await invite(site.store, { email: 'r@e.st', name: 'R', isDirector: true })
  const cookie = await sessionOf(proven('r@e.st'))
  const before = await site.store.list('')
  for (const path of ['/comments', '/decisions', '/review.json', '/people'])
    expect((await site.post(path, {}, cookie)).status).toBe(405)
  for (const method of ['PUT', 'DELETE', 'PATCH'])
    expect((await site.ask('/', { method, headers: cookie })).status).toBe(405)
  expect(await site.store.list('')).toEqual(before)
})

describe('the list of people', () => {
  it('has each address once, and says who is in', async () => {
    const list = async () =>
      (await peopleIn(site.store)).map(({ name, account }) => [
        ...[name, account !== null],
      ])
    expect(await list()).toEqual([['Sam', false]])
    await sessionOf()
    expect(await list()).toEqual([['Sam', true]])
    await expect(
      invite(site.store, {
        email: ' SAM@example.com',
        name: 'S',
        isDirector: false,
      })
    ).rejects.toThrow('sam@example.com is invited already')
    await expect(remove(site.store, 'no@example.com')).rejects.toThrow(
      'no@example.com is not invited'
    )
    await expect(
      invite(site.store, { email: 'no address', name: 'S', isDirector: false })
    ).rejects.toThrow()
  })

  it('takes nobody without a name, who would block all others', async () => {
    await expect(
      invite(site.store, { email: 'x@e.st', name: ' ', isDirector: false })
    ).rejects.toThrow('name')
    expect(await peopleIn(site.store)).toHaveLength(1)
  })

  it('can shut somebody out although another entry is broken', async () => {
    const cookie = await sessionOf()
    await site.store.set('people/broken', new Uint8Array(3), null)
    // The list says so instead of leaving somebody out
    await expect(peopleIn(site.store)).rejects.toThrow('people/broken')
    await remove(site.store, SAM)
    await expectNothing(cookie)
    await expect(remove(site.store, SAM)).rejects.toThrow('cannot be read')
  })
})
