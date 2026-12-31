/** All videos of a folder at one address, on this computer. */
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { listenLocally } from '@videocontrol/command'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { toDiscovery } from '../../project/src/entries.fakes'
import { DIRECTOR } from '@/drivers/director'
import { localGate, openLocally } from '@/drivers/local'
import { findVideos, libraryOf, nameFor } from '@/library'
import { fileOf } from '@/online.fakes'
import { BEGUN, fakeVideo, writeReview } from '@/review.fakes'

const ORIGIN = 'http://127.0.0.1:1'
let library: string
beforeEach(() => {
  library = mkdtempSync(join(tmpdir(), 'library-'))
})
afterEach(() => rmSync(library, { recursive: true }))

function add(name: string, title: string, online?: string) {
  const video = fakeVideo(join(library, name))
  writeReview(video)
  video.write('review/review.json', {
    title,
    online: online && { video: online, place: '../online.json' },
  })
  video.record(...BEGUN)
  return video
}
const pages = {
  page: async () => fileOf('the review page'),
  door: async (name: string) =>
    name === 'videos.html' ? fileOf('the list') : undefined,
}
const who = { whoIs: async () => DIRECTOR }
const open = (login: Parameters<typeof localGate>[1] = who) => {
  const gate = localGate(library, login, pages)
  return async (path: string, init: RequestInit = {}) => {
    const answer = await gate(new Request(`${ORIGIN}${path}`, init), '')
    const { status, headers } = answer
    return { status, to: headers.get('location'), text: await answer.text() }
  }
}

it('lists all that have a review, with their stages', async () => {
  add('second', 'Night Ferry').record(toDiscovery)
  add('first', 'Paper Boat', 'boat')
  mkdirSync(join(library, 'songs'))
  writeFileSync(join(library, 'online.json'), '{}')
  fakeVideo(join(library, 'begun')).record()
  const ask = open()
  expect(await ask('/')).toMatchObject({ status: 200, text: 'the list' })
  expect(JSON.parse((await ask('/videos.json')).text)).toEqual({
    me: DIRECTOR,
    videos: [
      { name: 'second', title: 'Night Ferry', stage: 'Discovery' },
      { name: 'boat', title: 'Paper Boat', stage: 'Making' },
    ],
  })
})

it('shows each below its name, and nothing for another name', async () => {
  add('first', 'Paper Boat')
  add('second', 'Night Ferry')
  const ask = open()
  for (const [name, title] of [
    ['first', 'Paper Boat'],
    ['second', 'Night Ferry'],
  ]) {
    expect((await ask(`/${name}`)).to).toBe(`/${name}/`)
    expect((await ask(`/${name}/`)).text).toBe('the review page')
    const { text } = await ask(`/${name}/review.json`)
    expect(JSON.parse(text).title).toBe(title)
  }
  for (const path of [
    '/third/',
    '/first/../third/',
    '/..%2ffirst/',
    '//first/',
  ])
    expect((await ask(path)).status).toBe(404)
})

it('writes into the video that the address names', async () => {
  add('first', 'Paper Boat')
  add('second', 'Night Ferry')
  const ask = open()
  const body = JSON.stringify({
    ...{ about: { type: 'video' }, kind: 'like', option: null, text: '' },
    ...{ version: null, edition: null, key: 'a'.repeat(64) },
  })
  const headers = { origin: ORIGIN }
  const sent = await ask('/second/comments', { method: 'POST', headers, body })
  expect(sent.status).toBe(200)
  const countOf = async (name: string) =>
    JSON.parse((await ask(`/${name}/review.json`)).text).comments.length
  expect([await countOf('first'), await countOf('second')]).toEqual([0, 1])
})

it('leads to the only one, and finds one that comes later', async () => {
  add('first', 'Paper Boat')
  const ask = open()
  expect(await ask('/')).toMatchObject({ status: 302, to: '/first/' })
  add('second', 'Night Ferry')
  expect((await ask('/second/review.json')).status).toBe(200)
  expect((await ask('/')).text).toBe('the list')
})

it('lists one that is broken too, and its page says what is wrong', async () => {
  add('first', 'Paper Boat')
  add('second', 'Night Ferry').write('agreements/decisions.json', '[')
  add('third', 'Calm').write('review/review.json', '{')
  const ask = open()
  const { videos } = JSON.parse((await ask('/videos.json')).text)
  expect(videos).toMatchObject([
    { title: 'Night Ferry', stage: 'Something is wrong with its files' },
    { title: 'Paper Boat', stage: 'Making' },
    { title: 'third', stage: 'Something is wrong with its files' },
  ])
  const { status, text } = await ask('/third/review.json')
  expect([status, text.includes('review.json')]).toEqual([500, true])
})

it('gives nothing to somebody whom the login does not know', async () => {
  add('first', 'Paper Boat')
  const ask = open({ whoIs: async () => undefined })
  for (const path of ['/', '/videos.json', '/first/', '/door/videos.html'])
    expect((await ask(path)).status).toBe(401)
})

it('takes the folder around a video, and one without a review itself', async () => {
  const { folder } = add('first', 'Paper Boat')
  expect(await libraryOf(folder)).toBe(library)
  expect(await libraryOf(library)).toBe(library)
})

it('makes a name for an address from any folder', () => {
  expect(nameFor('Paper Boat', [])).toBe('paper-boat')
  expect(nameFor('Übersee & Co.', [])).toBe('ubersee-co')
  expect(nameFor('paper_boat', ['paper-boat'])).toBe('paper-boat-2')
  // The place itself needs this one
  expect(nameFor('door', [])).toBe('video-door')
  expect(nameFor('舟', [])).toBe('video')
  expect(nameFor('a'.repeat(80), [])).toHaveLength(60)
})

it('leaves out what cannot be looked into', async () => {
  add('first', 'Paper Boat')
  const locked = join(library, 'locked')
  mkdirSync(locked, { mode: 0 })
  mkdirSync(join(library, 'other'))
  writeFileSync(join(library, 'other/review'), 'It was good')
  try {
    expect([...(await findVideos(library)).keys()]).toEqual(['first'])
  } finally {
    chmodSync(locked, 0o700)
  }
})

describe('opening', () => {
  it('says where they are shown already, and which one was asked for', async () => {
    const { folder } = add('first', 'Paper Boat')
    const first = await openLocally(folder)
    try {
      // The one that is open finds it
      const { folder: second } = add('second', 'Night Ferry')
      const at = `${new URL(first.url).origin}/second/`
      await expect(openLocally(second)).rejects.toThrow(at)
    } finally {
      await first.close()
    }
    const again = await openLocally(folder)
    await again.close()
    expect(again.url).toBe(first.url)
  })

  it('takes another port if something else has it', async () => {
    const { folder } = add('first', 'Paper Boat')
    const { url, close } = await openLocally(folder)
    await close()
    const other = await listenLocally(
      (_, response) => void response.end('Something else'),
      undefined,
      Number(new URL(url).port)
    )
    const opened = await openLocally(folder)
    await Promise.all([opened.close(), other.close()])
    expect(opened.url).not.toBe(url)
    expect(opened.url).toMatch(/\/first\/$/)
  })

  it('says how to begin where there is nothing, or no folder', async () => {
    for (const folder of [library, join(library, 'typo')])
      await expect(openLocally(folder)).rejects.toThrow('There is no review in')
  })
})
