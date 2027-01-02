import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { fileFrom } from '@/answers'
import { checkPlace, FROM_INSIDE, type CheckedPlace } from '@/drivers/check'
import { PIECE, readEdition, readNow } from '@/editions'
import { randomKey } from '@/hash'
import { createOnlineGate } from '@/online'
import {
  BOAT,
  fakeSite,
  fileOf,
  ORIGIN,
  showIn,
  type FakeSite,
} from '@/online.fakes'
import { invite } from '@/people'
import { fakeFiles } from '@/publicFiles.fakes'
import { putReview } from '@/put'
import { sectionOf } from '@/section'
import { begin } from '@/session'
import { proven } from '@/login.fakes'
import { EMPTY } from '@/view.fakes'

const OLD = 'https://old.test'
const OTHER = 'other'
const PRIVATE = { 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' }
const folder = mkdtempSync(join(tmpdir(), 'check-'))
afterAll(() => rmSync(folder, { recursive: true }))
const film = join(folder, 'film')
const bytes = Uint8Array.from({ length: PIECE + 9 }, (_, index) => index % 253)
writeFileSync(film, bytes)

let site: FakeSite
let place: CheckedPlace
/** The cookie of somebody who is really in. */
let cookie: string
beforeEach(async () => {
  site = fakeSite()
  const { store, service } = site
  const old = createOnlineGate({
    ...{ store, service, gate: 'gate-0' },
    page: async () => fileOf('the review page'),
    door: async () => fileOf('the door'),
  })
  const files = new Map([['video.mp4', film]])
  const edition = await putReview(site.video, { review: EMPTY, files })
  await site.show(edition, 0)
  await invite(site.video, { email: 'r@e.st', name: 'R', isDirector: true })
  cookie = (await begin(store, proven('r@e.st'))).split(';')[0]
  const section = sectionOf(store, OTHER)
  const others = await putReview(section, {
    ...{ review: { ...EMPTY, title: 'Another Boat' }, files },
  })
  const now = { edition: others, before: null, takesComments: false }
  await showIn(store, OTHER, now, 0, 'Another Boat')
  place = {
    ...{ address: ORIGIN, earlier: [OLD], store, isForTests: false },
    ...{ closed: ['/made-up/signup'], edition, title: EMPTY.title },
    ...{ name: BOAT, hidden: [] },
    others: [
      {
        ...{ name: OTHER, title: 'Another Boat', edition: others },
        files: ['video.mp4'],
      },
    ],
    files: new Map([['video.mp4', fileFrom(bytes)]]),
    ask: (request) =>
      (request.url.startsWith(OLD) ? old : site.gate)(request, ''),
  }
})

const failed = async (changed: Partial<CheckedPlace> = {}) =>
  (await checkPlace({ ...place, ...changed })).map(({ check }) => check)

it('finds nothing wrong with a sound place, and leaves nothing there', async () => {
  const keys = await site.store.list('')
  expect(await checkPlace(place)).toEqual([])
  expect(await site.store.list('')).toEqual(keys)
  expect(await checkPlace({ ...place, isForTests: true })).toEqual([])
})

it('finds nothing wrong while comments are open, either', async () => {
  await site.show(place.edition, 1, null, true)
  expect(await checkPlace({ ...place, isForTests: true })).toEqual([])
})

it('takes the review away only where that is allowed', async () => {
  const answer = () => site.ask(`/${BOAT}/review.json`, { headers: { cookie } })
  await checkPlace(place)
  expect((await answer()).status).toBe(200)
  await checkPlace({ ...place, isForTests: true })
  expect((await answer()).status).toBe(401)
})

it('asks for files where the review says that they are', async () => {
  const files = fakeFiles()
  const described = { review: EMPTY, files: new Map([['video.mp4', film]]) }
  const edition = await putReview(site.video, described, files)
  await site.show(edition, 1)
  const found = (await readEdition(site.video, edition))?.review.addresses
  const elsewhere = { files, addresses: found ?? {} }
  expect(await checkPlace({ ...place, edition, elsewhere })).toEqual([])
  const addresses = { 'video.mp4': 'https://files.test/another.mp4' }
  const wrong = { ...place, edition, elsewhere: { files, addresses } }
  expect((await checkPlace(wrong)).map(({ problem }) => problem)).toEqual([
    'It does not say where video.mp4 is',
  ])
})

describe('finds a place that', () => {
  const withHeader = (request: Request, name: string, value: string) => {
    const headers = new Headers(request.headers)
    headers.set(name, value)
    return new Request(request, { headers })
  }
  const changed = (
    change: (request: Request, answer: Response) => Response | undefined
  ): Partial<CheckedPlace> => ({
    ask: async (request) => {
      const answer = await place.ask(request)
      return change(request, answer) ?? answer
    },
  })
  const on =
    (path: string, status = 200) =>
    ({ url }: Request) =>
      new URL(url).pathname === path ? new Response('', { status }) : undefined

  it('gives those who are invited something that was not shown', async () => {
    const only = ['Nobody gets what was not shown']
    // It answers for whatever is asked for
    const anything = changed(({ url }, answer) =>
      url.includes('/file/') && answer.status === 404
        ? new Response('it', { headers: answer.headers })
        : undefined
    )
    expect(await failed(anything)).toContain(only[0])
    expect(await failed({ hidden: ['scrap-secret.mp4'] })).toEqual([])
    // It was sent all the same
    expect(await failed({ hidden: ['video.mp4'] })).toEqual(only)
  })

  it('gives a stranger a part of a file', async () => {
    const ask = (request: Request) =>
      place.ask(
        request.headers.has('range')
          ? withHeader(request, 'cookie', cookie)
          : request
      )
    expect(await failed({ ask })).toContain('A stranger gets nothing')
  })

  it('gives a stranger only the video', async () => {
    const ask = (request: Request) =>
      place.ask(
        request.url.endsWith('/video.mp4')
          ? withHeader(request, 'cookie', cookie)
          : request
      )
    expect(await failed({ ask })).toContain('A stranger gets nothing')
  })

  it('is open at an earlier address', async () => {
    const ask = (request: Request) =>
      request.url.startsWith(OLD)
        ? site.ask(new URL(request.url).pathname, { headers: { cookie } })
        : place.ask(request)
    expect(await failed({ ask })).toContain('A stranger gets nothing')
  })

  it('shows a stranger the pages', async () => {
    const page = changed(({ url, headers }) =>
      new URL(url).pathname === `/${BOAT}/` && !headers.has('cookie')
        ? new Response('the review page', { status: 401 })
        : undefined
    )
    expect(await failed(page)).toContain('A stranger gets nothing')
  })

  it('refuses a stranger with a status that lets others keep it', async () => {
    const asIfFine = changed((request, answer) =>
      answer.status === 401 && !request.headers.has('cookie')
        ? new Response(answer.body, { headers: answer.headers })
        : undefined
    )
    expect(await failed(asIfFine)).toContain('A stranger gets nothing')
  })

  it('takes any session', async () => {
    const ask = (request: Request) =>
      place.ask(
        // The real session must not be ended by it
        request.headers.has('cookie') && !request.url.endsWith('/logout')
          ? withHeader(request, 'cookie', cookie)
          : request
      )
    const found = await failed({ ask })
    expect(found).toContain('A made-up login gets nothing')
    expect(found).toContain('Somebody who was removed gets nothing')
  })

  it('takes any proof', async () => {
    expect(await failed(changed(on('/login')))).toEqual([
      'A made-up login gets nothing',
      'An earlier address lets nobody in',
      'What another website sends is refused',
    ])
  })

  it('shows something else than what was built', async () => {
    const check = 'An invited person gets what was built'
    const otherAt = (index: number) => {
      const other = Uint8Array.from(bytes)
      other[index] += 1
      return new Map([['video.mp4', fileFrom(other)]])
    }
    const middle = Math.floor(bytes.length / 2)
    expect(await failed({ files: otherAt(middle) })).toEqual([check])
    // A whole video is only read where that costs nobody anything
    const end = otherAt(PIECE + 3)
    expect(await failed({ files: end })).toEqual([])
    expect(await failed({ title: 'Another' })).toEqual([check])
    // This withdraws it, so it comes last
    expect(await failed({ files: end, isForTests: true })).toEqual([check])
  })

  it('cannot begin in the middle', async () => {
    const ask = (request: Request) => {
      const headers = new Headers(request.headers)
      headers.delete('range')
      return place.ask(new Request(request, { headers }))
    }
    expect(await failed({ ask })).toEqual([
      'An invited person gets what was built',
    ])
  })

  it('takes what another website sends', async () => {
    const ask = (request: Request) =>
      place.ask(
        request.method === 'POST'
          ? withHeader(request, 'origin', new URL(request.url).origin)
          : request
      )
    expect(await failed({ ask })).toEqual([
      'What another website sends is refused',
    ])
  })

  it('takes comments that it does not offer', async () => {
    const check = 'What is not offered is refused'
    const open = changed((request) =>
      request.headers.has('cookie')
        ? on(`/${BOAT}/comments`)(request)
        : undefined
    )
    expect(await failed(open)).toContain(check)
    const ask = async (request: Request) => {
      if (request.url === `${ORIGIN}/${BOAT}/decisions`)
        await site.video.set(`comments/${randomKey()}`, bytes, null)
      return place.ask(request)
    }
    expect(await failed({ ask })).toEqual([check])
  })

  it('lets people make accounts with a password', async () => {
    expect(await failed(changed(on('/made-up/signup')))).toEqual([
      'The login service offers nothing else',
    ])
  })

  it('lets others keep an answer', async () => {
    const kept = changed((_, answer) => {
      const headers = new Headers(answer.headers)
      headers.set('Cache-Control', 'public, max-age=60')
      return new Response(answer.body, { status: answer.status, headers })
    })
    expect(await failed(kept)).toEqual(['Nobody on the way keeps a copy'])
  })

  it('lets others keep the video for friends', async () => {
    const kept = changed(({ url }, answer) =>
      url.endsWith('.mp4') && url.includes('/watch/')
        ? new Response(answer.body, { status: answer.status, headers: PRIVATE })
        : undefined
    )
    expect(await failed(kept)).toEqual(['Nobody on the way keeps a copy'])
  })

  it('goes on after everything was withdrawn', async () => {
    // Its own state says that nothing is shown, but the gate does not look
    const ask = async (request: Request) =>
      request.url.endsWith('/review.json') && request.headers.has('cookie')
        ? new Response('{}', { headers: { 'Cache-Control': 'no-store' } })
        : place.ask(request)
    expect(await failed({ ask, isForTests: true })).toContain(
      'Nobody gets anything after it is withdrawn'
    )
  })

  const atOld = (instead: CheckedPlace['ask']): Partial<CheckedPlace> => ({
    ask: (request) =>
      request.url.startsWith(OLD) ? instead(request) : place.ask(request),
  })
  const here = (request: Request) =>
    site.gate(new Request(request.url.replace(OLD, ORIGIN), request), '')

  it('takes something at an earlier address', async () => {
    for (const path of ['/made-up/signup', '/login', `/${BOAT}/comments`])
      expect(
        await failed(
          atOld(async (request) => on(path)(request) ?? place.ask(request))
        )
      ).not.toEqual([])
  })

  it('still lets people in at an earlier address', async () => {
    expect(await failed(atOld(here))).toContain(
      'An earlier address lets nobody in'
    )
  })

  it('refuses, and sends the video with that', async () => {
    const sends = changed(({ url, headers }) =>
      url.endsWith('.mp4') && !headers.has('cookie')
        ? new Response(bytes, { status: 401 })
        : undefined
    )
    expect(await failed(sends)).toContain('A stranger gets nothing')
  })

  const FRIENDS = 'Only a link opens a video for friends'
  const isForFriends = ({ url }: Request) => url.includes('/watch/')

  it('opens nothing for friends', async () => {
    const closed = changed((request, answer) =>
      isForFriends(request)
        ? new Response('', { status: 404, headers: answer.headers })
        : undefined
    )
    expect(await failed(closed)).toEqual([FRIENDS])
  })

  it('opens the same with any link, or after it has ended', async () => {
    // As a gate that has kept what the first link opened
    const kept = new Map<string, { text: string; headers: Headers }>()
    const always = async (request: Request) => {
      const answer = await place.ask(request)
      if (!isForFriends(request) || request.method === 'HEAD') return answer
      const what = request.url.endsWith('.mp4') ? 'video' : 'page'
      const { headers } = answer
      if (answer.ok) kept.set(what, { text: await answer.text(), headers })
      const first = kept.get(what)
      return first ? new Response(first.text, first) : answer
    }
    expect(await failed({ ask: always })).toEqual([FRIENDS, FROM_INSIDE])
  })

  it('goes on opening a link that has ended', async () => {
    let film = ''
    const ask = async (request: Request) => {
      const answer = await place.ask(request)
      const isFilm = isForFriends(request) && request.url.endsWith('.mp4')
      if (!isFilm || request.method === 'HEAD') return answer
      if (answer.ok) {
        film = await answer.text()
        return new Response(film, answer)
      }
      const hasEnded = (await site.video.list('links/')).length === 0
      return hasEnded ? new Response(film) : answer
    }
    expect(await failed({ ask })).toEqual([FRIENDS])
  })

  it('opens a video with a link that was made up', async () => {
    let real = ''
    const any = async (request: Request) => {
      const answer = await place.ask(request)
      if (!isForFriends(request) || request.url.startsWith(OLD)) return answer
      if (answer.ok) real = request.url.replace('/video.mp4', '')
      const isThere = (await site.video.list('links/')).length > 0
      return !answer.ok && isThere ? place.ask(new Request(real)) : answer
    }
    expect(await failed({ ask: any })).toEqual([FRIENDS])
  })

  it('opens a link at an earlier address', async () => {
    const ask = (request: Request) =>
      isForFriends(request) && request.url.startsWith(OLD)
        ? here(request)
        : place.ask(request)
    expect(await failed({ ask })).toEqual([FRIENDS])
  })

  it('lets search engines list the video', async () => {
    const listed = changed((_, answer) => {
      const headers = new Headers(answer.headers)
      headers.delete('X-Robots-Tag')
      return new Response(answer.body, { status: answer.status, headers })
    })
    expect(await failed(listed)).toEqual([FRIENDS])
  })

  it('goes on for friends after it was withdrawn', async () => {
    const list = async (prefix: string) =>
      prefix.endsWith('/links/') ? [] : site.store.list(prefix)
    const ask = async (request: Request) => {
      const answer = await place.ask(request)
      return isForFriends(request) &&
        answer.status === 404 &&
        (await readNow(site.video))?.edition === null
        ? new Response('A trial for friends')
        : answer
    }
    const store = { ...site.store, list }
    expect(await failed({ store, ask, isForTests: true })).toEqual([
      'Nobody gets anything after it is withdrawn',
    ])
  })

  it('does not log people out', async () => {
    const ask = async (request: Request) =>
      request.url.endsWith('/logout') &&
      request.headers.get('origin') === ORIGIN
        ? new Response()
        : place.ask(request)
    expect(await failed({ ask })).toEqual([
      'Somebody who has logged out gets nothing',
    ])
  })

  describe('leads from one video into another', () => {
    const toOther = ({ url }: Request) =>
      new URL(url).pathname.startsWith(`/${OTHER}/`)
    const finds = async (wrong: Partial<CheckedPlace>) =>
      expect(await failed(wrong)).toContain(FROM_INSIDE)
    /** Asks for something of the own video instead. */
    const inOwn = (request: Request) =>
      place.ask(new Request(request.url.replace(OTHER, BOAT), request))

    it('with the review', () =>
      finds(
        changed((request) =>
          toOther(request) && request.headers.has('cookie')
            ? on(`/${OTHER}/review.json`)(request)
            : undefined
        )
      ))

    it('with a file, also below the own name', async () => {
      const [{ edition }] = place.others
      for (const name of [OTHER, BOAT])
        await finds(
          changed((request) =>
            request.headers.has('cookie')
              ? on(`/${name}/file/${edition}/video.mp4`)(request)
              : undefined
          )
        )
    })

    it('with the invitation to another one', () =>
      finds({
        ask: (request) =>
          toOther(request) && request.headers.has('cookie')
            ? inOwn(request)
            : place.ask(request),
      }))

    it('without any login', () =>
      finds({
        ask: (request) =>
          toOther(request) &&
          !isForFriends(request) &&
          !request.headers.has('cookie')
            ? inOwn(withHeader(request, 'cookie', cookie))
            : place.ask(request),
      }))

    it('with an answer that tells that it is there', () =>
      finds(
        changed((request, answer) =>
          toOther(request)
            ? new Response('Not for you', {
                ...{ status: 403, headers: answer.headers },
              })
            : undefined
        )
      ))

    it('with the list', () =>
      finds(
        changed(({ url, headers }) =>
          url.endsWith('/videos.json') && headers.has('cookie')
            ? Response.json({ videos: [{ name: BOAT }, { name: OTHER }] })
            : undefined
        )
      ))

    it('with a comment', async () => {
      await finds(changed(on(`/${OTHER}/comments`)))
      // It is stored in the wrong place, and the answer does not tell
      await site.show(place.edition, 1, null, true)
      const other = sectionOf(site.store, OTHER)
      const ask = async (request: Request) => {
        const answer = await place.ask(request)
        if (request.url.endsWith(`/${BOAT}/comments`) && answer.ok)
          await other.set(`comments/${randomKey()}`, bytes, null)
        return answer
      }
      expect(await failed({ ask, isForTests: true })).toEqual([FROM_INSIDE])
    })

    it('with a link for friends', async () => {
      const ask = (request: Request) =>
        toOther(request) && isForFriends(request)
          ? inOwn(request)
          : place.ask(request)
      expect(await failed({ ask })).toEqual([FROM_INSIDE])
    })
  })

  it('does not answer', async () => {
    const ask = () => Promise.reject(new Error('No line'))
    expect(new Set(await failed({ ask })).size).toBeGreaterThan(5)
  })
})
