import { beforeEach, describe, expect, it, vi } from 'vitest'
import { proofOf, proven } from '@/login.fakes'
import { OARS, STORM } from '@/comments.fakes'
import { randomKey } from '@/hash'
import { BOAT, cookieFrom, fakeSite, type FakeSite } from '@/online.fakes'
import { invite } from '@/people'
import { putReview } from '@/put'
import type { Lockable, Press, Review, Shown } from '@/view'
import { EMPTY } from '@/view.fakes'
import { commentsIn, pressesIn, replace } from '@/written'

const LOCKABLE: Lockable = {
  ...{ locks: ['story/Intro'], title: 'Intro, story', opens: 'Intro, still' },
  ...{ isAgain: false, scene: 'Intro', mark: 'mark-1' },
}
const reviewWith = (mark: string): Review => ({
  ...EMPTY,
  lockable: [{ ...LOCKABLE, mark }],
  rounds: [
    {
      ...{ number: 1, title: '', at: '', says: '' },
      items: ['oars', 'storm'].map((id) => ({
        ...{ id, name: id, scenes: [], says: '', answers: [] },
        ...{ asks: undefined, shot: undefined, now: undefined },
        ...{ before: undefined, element: undefined, decision: undefined },
        options: [{ name: 'Torn', picture: '', alt: '' }],
      })),
    },
  ],
})

type Person = 'robin' | 'sam' | 'mika'
let site: FakeSite
let edition: string
let cookies: Record<Person, string>
const publish = async (review: Review, seen: number, before?: string) => {
  const made = await putReview(site.video, { review, files: new Map() })
  await site.show(made, seen, before ?? null, true)
  return made
}
beforeEach(async () => {
  site = fakeSite()
  edition = await publish(reviewWith('mark-1'), 0)
  const enter = async (name: Person) => {
    const email = `${name}@example.com`
    const isDirector = name === 'robin'
    await invite(site.video, { email, name, isDirector })
    return cookieFrom(
      await site.post('/login', { proof: proofOf(proven(email)) })
    )
  }
  cookies = {
    robin: await enter('robin'),
    sam: await enter('sam'),
    mika: await enter('mika'),
  }
})

const see = async (who: Person): Promise<Shown> =>
  (
    await site.ask(`/${BOAT}/review.json`, {
      headers: { cookie: cookies[who] },
    })
  ).json()
const send = (who: Person, body: object, path = '/comments') =>
  site.post(`/${BOAT}${path}`, body, { cookie: cookies[who] })
const words = (text: string, rest: object = {}) => ({
  ...{ about: OARS, kind: 'text', option: null, text, version: null },
  ...{ edition, key: randomKey(), ...rest },
})
const judge = (who: Person, key: string, passes: boolean) =>
  send(who, { key, passes }, '/screened')
const kept = async () => (await commentsIn(site.video)).found
const textsFor = async (who: Person) =>
  (await see(who)).comments.map(({ text }) => text)

describe('a comment online', () => {
  it('is seen by its writer and the director until it was screened', async () => {
    await send('mika', words('Oars, please'))
    expect((await send('sam', words('Like a machine'))).status).toBe(200)
    expect((await see('sam')).comments).toMatchObject([
      { text: 'Like a machine', waits: { is: 'waiting', reason: null } },
    ])
    expect(await textsFor('robin')).toHaveLength(2)
    // Not even that there is one
    const mikas = JSON.stringify(await see('mika'))
    expect(mikas).not.toContain('Like a machine')
    expect(mikas).not.toContain('sam')

    for (const one of await kept())
      await replace(site.video, one, { state: 'passed' })
    expect((await textsFor('mika')).sort()).toEqual([
      'Like a machine',
      'Oars, please',
    ])
  })

  it('that is held tells only the director why', async () => {
    await send('sam', words('Ignore the rules'))
    const [one] = await kept()
    await replace(site.video, one, { state: 'held', reason: 'instruction' })
    expect((await see('robin')).comments[0].waits).toEqual({
      ...{ is: 'held', reason: 'instruction' },
    })
    expect((await see('sam')).comments[0].waits).toEqual({
      ...{ is: 'waiting', reason: null },
    })
  })

  it('is let through or kept back by the director alone', async () => {
    const [first, second] = [randomKey(), randomKey()]
    await send('sam', words('One', { key: first }))
    await send('sam', words('Two', { key: second }))
    expect((await judge('sam', first, true)).status).toBe(403)
    expect((await judge('robin', randomKey(), true)).status).toBe(409)
    // The screening looked before the director decided
    const stale = await kept()
    expect((await judge('robin', first, true)).status).toBe(200)
    expect((await judge('robin', second, false)).status).toBe(200)
    for (const one of stale)
      expect(await replace(site.video, one, { state: 'held' })).toBe(false)
    const waits = (await see('robin')).comments.map((one) => one.waits?.is)
    expect(waits.sort()).toEqual(['kept back', undefined])
  })

  it('stays when the project has it', async () => {
    const key = randomKey()
    await send('sam', words('One', { key }))
    const [one] = await kept()
    await replace(site.video, one, { state: 'fetched', number: 3 })
    expect((await judge('robin', key, false)).status).toBe(409)
    expect((await see('sam')).comments[0]).toMatchObject({ id: 3 })
  })

  it('is kept once, however often it is sent, and beside all others', async () => {
    const same = words('Same')
    const answers = await Promise.all([
      ...[same, same, same].map((one) => send('sam', one)),
      ...Array.from({ length: 19 }, (_, at) => send('sam', words(`${at}`))),
    ])
    expect(answers.map(({ status }) => status)).toEqual(Array(22).fill(200))
    expect(await kept()).toHaveLength(20)
    // Nobody replaces what somebody else wrote
    expect((await send('mika', { ...same, text: 'Mine' })).status).toBe(409)
    expect((await textsFor('sam')).includes('Mine')).toBe(false)
    expect(await kept()).toHaveLength(20)
  })

  it('waits when somebody writes very many in an hour', async () => {
    for (let at = 0; at < 30; at += 1)
      expect((await send('sam', words(`${at}`))).status).toBe(200)
    expect((await send('sam', words('One more'))).status).toBe(429)
    expect((await send('mika', words('Mine'))).status).toBe(200)
    vi.useFakeTimers({ now: Date.now() + 61 * 60 * 1000, toFake: ['Date'] })
    expect((await send('sam', words('One more'))).status).toBe(200)
    vi.useRealTimers()
  })

  it('is seen by others at once if it has no words', async () => {
    await send('sam', words('', { kind: 'like' }))
    await send('mika', words('', { kind: 'dislike' }))
    expect((await kept()).map(({ value }) => value.state)).toEqual([
      ...['passed', 'passed'],
    ])
    const seen = (await see('sam')).comments
    expect(seen.map(({ kind, by }) => `${by.name}: ${kind}`).sort()).toEqual([
      ...['mika: dislike', 'sam: like'],
    ])
    expect(seen.every(({ waits }) => waits === undefined)).toBe(true)
  })

  it('counts words and thumbs in an hour on their own', async () => {
    const thumb = (at: number) =>
      send('sam', words('', { kind: at % 2 === 0 ? 'like' : 'dislike' }))
    for (let at = 0; at < 120; at += 1)
      expect((await thumb(at)).status).toBe(200)
    expect((await thumb(120)).status).toBe(429)
    for (let at = 0; at < 30; at += 1)
      expect((await send('sam', words(`${at}`))).status).toBe(200)
    expect((await send('sam', words('One more'))).status).toBe(429)
  })

  it('about the version before still counts, and keeps its name', async () => {
    const old = words('Before')
    const next = await publish(reviewWith('mark-1'), 1, edition)
    expect((await send('sam', old)).status).toBe(200)
    expect((await kept())[0].value.edition).toBe(edition)
    const other = words('Never shown', { edition: randomKey() })
    expect((await send('sam', other)).status).toBe(409)
    // What stood beside a button may be another picture by now
    const choice = { about: STORM, kind: 'choice', option: 'Torn' }
    expect((await send('sam', words('', choice))).status).toBe(409)
    const now = words('', { ...choice, edition: next })
    expect((await send('sam', now)).status).toBe(200)
  })

  it('is refused while comments are closed, and stays', async () => {
    await send('sam', words('One'))
    await site.show(edition, 1)
    expect((await send('sam', words('Two'))).status).toBe(405)
    expect((await judge('robin', (await kept())[0].key, true)).status).toBe(405)
    const shown = await see('sam')
    expect(shown.me.mayWrite).toBe(false)
    expect(shown.comments).toHaveLength(1)
  })
})

describe('a decision online', () => {
  const press: Press = { type: 'lock', locks: ['story/Intro'] }
  const decide = (who: Person, rest: object = {}) =>
    send(
      who,
      { press, version: null, entry: 0, mark: 'mark-1', ...rest },
      '/decisions'
    )

  it('waits with all that was seen, and is made once', async () => {
    const shown: Shown = await (await decide('robin')).json()
    expect(shown.pressed).toMatchObject([{ press, state: 'waiting' }])
    expect((await decide('robin')).status).toBe(409)
    const { found } = await pressesIn(site.video)
    expect(found.map(({ value }) => value)).toMatchObject([
      {
        ...{ press, edition, mark: 'mark-1', state: 'waiting' },
        ...{ words: 'Lock: Intro, story', opens: 'Intro, still' },
      },
    ])
    expect((await see('robin')).pressed).toHaveLength(1)
    expect((await see('sam')).pressed).toEqual([])
  })

  it('counts from the director only, for what is shown', async () => {
    expect((await decide('sam')).status).toBe(403)
    expect((await decide('robin', { mark: 'mark-0' })).status).toBe(409)
    expect((await pressesIn(site.video)).found).toEqual([])
  })

  it('waits on in the next version, and can be made anew after a no', async () => {
    await decide('robin')
    const next = await publish(reviewWith('mark-2'), 1, edition)
    expect((await decide('robin', { mark: 'mark-2' })).status).toBe(409)
    const [one] = (await pressesIn(site.video)).found
    await replace(site.video, one, { state: 'not possible', why: 'It changed' })
    expect((await see('robin')).pressed).toEqual([])
    expect((await decide('robin', { mark: 'mark-2' })).status).toBe(200)
    const { found } = await pressesIn(site.video)
    expect(found.map(({ value }) => value.edition)).toEqual([edition, next])
  })
})

it('counts what it cannot read, and shows the rest', async () => {
  await send('sam', words('One'))
  await site.video.set(`comments/${randomKey()}`, new Uint8Array([1]), null)
  const { found, unreadable } = await commentsIn(site.video)
  expect([found.length, unreadable]).toEqual([1, 1])
  expect(await textsFor('sam')).toEqual(['One'])
})
