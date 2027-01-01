import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { change, PIECE, readEdition, readNow, withdraw } from '@/editions'
import { linkIn } from '@/links'
import { BOAT } from '@/online.fakes'
import { invite, peopleIn } from '@/people'
import { noAnswer } from '@/patiently'
import { fakePlace, type FakePlace } from '@/publish.fakes'
import { publish, takeAway, tryPlace } from '@/publish'
import { comment, SAM } from '@/comments.fakes'
import { randomKey } from '@/hash'
import { HIDDEN, SHOWN, WITH_SCRAPS } from '@/scraps.fakes'
import { sectionOf } from '@/section'
import { shareFilm } from '@/share'
import { readSite } from '@/site'
import { EMPTY } from '@/view.fakes'
import { commentsIn, replace, takingInto } from '@/written'

const folder = mkdtempSync(join(tmpdir(), 'publish-'))
afterAll(() => rmSync(folder, { recursive: true }))
const film = join(folder, 'film')
writeFileSync(film, new Uint8Array(2 * PIECE + 5).fill(7))
/** Another film, so that it has to be sent. */
const newer = join(folder, 'newer')
writeFileSync(newer, new Uint8Array(2 * PIECE + 5).fill(8))
const page = join(folder, 'index.html')
writeFileSync(page, 'the review page')
const pages = new Map([['index.html', page]])
const described = (title = EMPTY.title, length = 30, path = film) => ({
  review: { ...EMPTY, title, length },
  files: new Map([['video.mp4', path]]),
})

let place: FakePlace
let said: string[]
beforeEach(async () => {
  place = await fakePlace()
  said = []
})
const put = (what = described(), name = BOAT) =>
  publish({
    ...{ described: what, name, place, pages },
    section: sectionOf(place.store, name),
    address: `${place.address}/${name}`,
    keyFile: '/keys/mine.key',
    say: (text) => void said.push(text),
  })
const inside = (name = BOAT) => sectionOf(place.kept, name)
const now = (name = BOAT) => readNow(inside(name))
const site = () => readSite(place.kept)
const shown = async (name = BOAT) => (await now(name))?.edition ?? null
const editions = async () =>
  new Set((await inside().list('editions/')).map((key) => key.split('/')[1]))
const trials = async () =>
  (await place.kept.list('videos/')).filter((key) => key.includes('/_'))
/** Lets everybody read everything. */
const open = ({ url }: Request) =>
  url.endsWith('/review.json') ? new Response('{}') : undefined
const crash = () => {
  throw new Error('The line is dead')
}

describe('publish', () => {
  it('installs, tries the place and shows the review', async () => {
    const done = await put()
    expect(place.installed).toEqual(['gate-1'])
    expect(await now()).toMatchObject({ takesComments: false })
    expect(await site()).toMatchObject({ gate: 'gate-1', isOpen: true })
    // The made-up one is gone again, and so is the made-up visitor
    expect([...(await editions())]).toEqual([await shown()])
    expect(await trials()).toEqual([])
    expect(await peopleIn(inside())).toEqual([])
    expect(done).toContain(`${place.address}/${BOAT}`)
    expect(done).toContain('2.0 MB')
  })

  it('puts nothing there of a scrap that guests do not see', async () => {
    const files = new Map(
      ['video.mp4', ...SHOWN, ...HIDDEN].map((id) => [id, film])
    )
    await put({ review: WITH_SCRAPS, files })
    const keys = await place.kept.list('')
    const values = await Promise.all(
      keys.map(async (key) =>
        new TextDecoder().decode((await place.kept.get(key))?.value)
      )
    )
    const everything = [...keys, ...values].join('\n')
    expect(everything).toContain('scrap-boat.mp4')
    expect(everything).not.toMatch(/secret|hush|lost/i)
  })

  it('asks the place for no scrap that stays here, not even by its name', async () => {
    const asked: string[] = []
    place.instead = ({ url }) => void asked.push(url)
    const files = new Map([...SHOWN, ...HIDDEN].map((id) => [id, film]))
    await put({ review: WITH_SCRAPS, files })
    expect(asked.join()).toContain('scrap-boat.mp4')
    expect(asked.join()).not.toMatch(/secret|hush|lost/i)
  })

  it('takes a scrap away at once that guests do not see any more', async () => {
    const files = new Map([
      ['video.mp4', film],
      ...SHOWN.map((id) => [id, newer] as const),
    ])
    await put({ review: WITH_SCRAPS, files })
    const before = await shown()
    const pieces = () => inside().list('contents/')
    expect(await pieces()).toHaveLength(4)
    await put({ review: EMPTY, files: new Map([['video.mp4', film]]) })
    expect(await now()).toMatchObject({ before })
    // What they watch is still there to the end, and nothing else
    expect(await pieces()).toHaveLength(2)
    const earlier = await readEdition(inside(), before ?? '')
    expect(Object.keys(earlier?.files ?? {})).toEqual(['video.mp4'])
    expect(JSON.stringify(earlier)).not.toContain('About boat')
  })

  it('keeps one of the version before that guests still see', async () => {
    const files = new Map(SHOWN.map((id) => [id, film]))
    await put({ review: WITH_SCRAPS, files })
    const before = await shown()
    await put({ review: WITH_SCRAPS, files })
    const earlier = await readEdition(inside(), before ?? '')
    expect(Object.keys(earlier?.files ?? {})).toContain('scrap-boat.mp4')
    expect(await inside().list('contents/')).toHaveLength(2)
  })

  it('sends nothing again, and removes what nobody can see any more', async () => {
    await put()
    const sent: string[] = []
    place.kept.beforeWrite = (key) => void sent.push(key)
    await put(described(undefined, 40))
    expect(sent.filter((key) => key.includes(`/${BOAT}/contents/`))).toEqual([])
    const first = await inside().list('contents/')
    await put(described(undefined, 50, newer))
    await put(described(undefined, 60, newer))
    const left = await inside().list('contents/')
    expect(left).toHaveLength(2)
    expect(left.filter((key) => first.includes(key))).toEqual([])
  })

  it('says so if it is not known what people see', async () => {
    place.kept.beforeWrite = async () => {
      place.kept.answers = false
    }
    await expect(put()).rejects.toThrow('It is not known')
  })

  it('installs nothing the second time, and keeps the one before', async () => {
    await put()
    const first = await shown()
    await put(described(undefined, 40))
    expect(place.installed).toEqual(['gate-1'])
    expect(await now()).toMatchObject({ before: first })
    expect((await editions()).size).toBe(2)
    await put(described(undefined, 50))
    expect(await editions()).toEqual(
      new Set([await shown(), (await now())?.before])
    )
  })

  it('tries a new gate before that shows anything', async () => {
    await put()
    place.gate = 'gate-2'
    place.instead = (request) =>
      request.headers.has('range') ? new Response('all of it') : undefined
    await expect(put()).rejects.toThrow('A stranger gets nothing')
    expect(place.installed).toEqual(['gate-1', 'gate-2'])
    expect(await site()).toMatchObject({ gate: 'gate-2', isOpen: false })
    expect(said.filter((text) => text.startsWith('Uploading'))).toHaveLength(1)
  })

  it('shows the earlier review again while a new one is uploaded', async () => {
    await put()
    const first = await shown()
    place.gate = 'gate-2'
    place.kept.beforeWrite = async (key) => {
      if (key.includes(`/${BOAT}/contents/`))
        throw new Error('The line is dead')
    }
    await expect(put(described(undefined, 30, newer))).rejects.toThrow(
      'People see "Paper Boat"'
    )
    expect(await now()).toMatchObject({ edition: first })
    expect(await site()).toMatchObject({ gate: 'gate-2', isOpen: true })
  })

  it('keeps comments open, also behind a new gate', async () => {
    await put()
    const before = await now()
    if (!before) throw new Error('Nothing is shown')
    const changed = { ...before, takesComments: true }
    await change(inside(), before.number, changed)
    place.gate = 'gate-2'
    await put()
    expect(await now()).toMatchObject({ takesComments: true })
  })

  it('leaves no trial behind if that breaks off', async () => {
    place.kept.beforeWrite = async (key) => {
      if (key.includes('/people/')) crash()
    }
    await expect(put()).rejects.toThrow('Nobody sees anything')
    expect(await trials()).toEqual([])
    expect(await site()).toMatchObject({ isOpen: false })
  })

  it('goes on after a trial that was left there', async () => {
    place.kept.beforeWrite = async (key) => {
      if (key.includes('/people/')) place.kept.beforeWrite = crash
    }
    await expect(put()).rejects.toThrow('Nobody sees anything')
    expect(await trials()).not.toEqual([])
    place.kept.beforeWrite = () => undefined
    await put()
    expect(await trials()).toEqual([])
    expect(await now()).toMatchObject({ before: null })
  })

  it('takes everything offline if the last look finds something', async () => {
    place.instead = ({ url, headers }) =>
      said.at(-1)?.startsWith('Trying once more') &&
      url.endsWith('/review.json') &&
      !headers.has('cookie')
        ? new Response('{}')
        : undefined
    await expect(put()).rejects.toThrow('A stranger gets nothing')
    expect(await shown()).toBeNull()
    // And it is tried from the start again, before anything is uploaded
    said = []
    place.instead = undefined
    await put()
    expect(said[0]).toBe('Trying to get in without an invitation')
  })

  it('shows nothing if it was overtaken by withdraw', async () => {
    await put()
    let isDone = false
    place.kept.beforeWrite = async (key) => {
      if (!key.includes('/contents/') || isDone) return
      isDone = true
      await withdraw(inside())
    }
    await expect(put(described(undefined, 30, newer))).rejects.toThrow(
      'withdrawn or published'
    )
    expect(await shown()).toBeNull()
  })

  it('does not replace another video, and names both', async () => {
    await put()
    const first = await shown()
    const other = put(described('Another'))
    await expect(other).rejects.toThrow('"Paper Boat"')
    await expect(put(described('Another'))).rejects.toThrow('"Another"')
    expect(await shown()).toBe(first)
  })

  it('shows no words about another video, and loses none', async () => {
    const written = async () => (await commentsIn(inside())).found
    await put()
    const { id: _, ...one } = comment(1, SAM, { type: 'video' })
    const taking = takingInto(inside(), null)
    await taking.add({ ...one, key: randomKey() }, null)
    await takeAway(sectionOf(place.store, BOAT))
    await expect(put(described('Another'))).rejects.toThrow('"Paper Boat"')
    // The same one again keeps what was said
    await put()
    expect(await written()).toHaveLength(1)
    await takeAway(sectionOf(place.store, BOAT))
    const [found] = await written()
    await replace(inside(), found, { state: 'fetched', number: 1 })
    await put(described('Another'))
    expect(await written()).toEqual([])
    await taking.add({ ...one, key: randomKey() }, null)
    await put(described('Another', 40))
    expect(await written()).toHaveLength(1)
  })

  it('touches no site that it does not know', async () => {
    place.instead = () => new Response('A shop')
    place.installed.push('something else')
    await expect(put()).rejects.toThrow('/keys/mine.key')
    expect(place.installed).toEqual(['something else'])
  })

  it('uploads nothing while nobody could log in, and says what is missing', async () => {
    place.missing = ['Switch on Google']
    await expect(put()).rejects.toThrow('Switch on Google')
    expect(await shown()).toBeNull()
    expect(said).not.toContain('Uploading the review')
    place.missing = []
    said = []
    await put()
    // It was not tried before, because nobody could log in
    const tried = said.indexOf('Trying to get in without an invitation')
    expect(tried).toBeGreaterThan(-1)
    expect(tried).toBeLessThan(said.indexOf('Uploading the review'))
    expect(place.installed).toEqual(['gate-1'])
    expect(await shown()).not.toBeNull()
  })

  it('tries a place again after it was found open', async () => {
    place.instead = open
    await expect(put()).rejects.toThrow('not safe')
    await expect(put()).rejects.toThrow('not safe')
    expect(said).not.toContain('Uploading the review')
  })

  it('shows nothing if the last look cannot be prepared', async () => {
    await put()
    const first = await shown()
    place.earlier = () => Promise.reject(new Error('No answer'))
    await expect(put(described(undefined, 40))).rejects.toThrow('No answer')
    expect(await shown()).toBe(first)
  })

  it('shows nothing old behind a gate that was not tried', async () => {
    await put()
    place.gate = 'gate-2'
    place.earlier = () => Promise.reject(new Error('No answer'))
    await expect(put()).rejects.toThrow('Nobody sees anything')
    expect(await site()).toMatchObject({ isOpen: false })
  })

  it('keeps those who are invited', async () => {
    await put()
    await invite(inside(), { email: 's@e.st', name: 'S', isDirector: false })
    place.gate = 'gate-2'
    await put()
    expect(await peopleIn(inside())).toHaveLength(1)
  })
})

describe('a second video', () => {
  const OTHER = 'boat-2'
  const second = (length?: number) => put(described('Second', length), OTHER)

  it('needs no installing, and changes nothing about the first', async () => {
    await put()
    await invite(inside(), { email: 's@e.st', name: 'S', isDirector: false })
    await shareFilm(inside(), {
      ...{ path: film, title: 'x', version: 'v', picture: undefined },
    })
    const all = async () => (await inside().list('')).join()
    const before = [await now(), await all()]
    said = []
    expect(await second()).toContain(`"Second" is online`)
    expect(place.installed).toEqual(['gate-1'])
    expect(said.join()).not.toContain('until')
    expect([await now(), await all()]).toEqual(before)
    expect(await linkIn(inside())).toBeDefined()
    expect(await peopleIn(inside(OTHER))).toEqual([])
  })

  it('says whom a new login interrupts, and brings all back', async () => {
    await put()
    await second()
    said = []
    place.gate = 'gate-2'
    await put(described(undefined, 40))
    expect(said[0]).toMatch(/^Nobody can watch "Paper Boat", "Second" until/)
    expect(await site()).toMatchObject({ gate: 'gate-2', isOpen: true })
    expect(await shown(OTHER)).not.toBeNull()
  })

  it('comes back after an update that broke off on the way', async () => {
    await put()
    await second()
    const both = [await shown(), await shown(OTHER)]
    place.gate = 'gate-2'
    place.kept.beforeWrite = (key) => {
      if (key.startsWith('videos/_')) place.kept.beforeWrite = crash
    }
    const broken = second(40)
    await expect(broken).rejects.toThrow('"Paper Boat", "Second" can be seen')
    expect(await site()).toMatchObject({ gate: 'gate-2', isOpen: false })
    place.kept.beforeWrite = () => undefined
    await second(40)
    expect(await site()).toMatchObject({ isOpen: true })
    expect(await shown()).toBe(both[0])
    expect(await now(OTHER)).toMatchObject({ before: both[1] })
  })

  it('is closed with the others if one is found open', async () => {
    await put()
    await second()
    place.instead = (request) =>
      said.at(-1)?.startsWith('Trying once more') ? open(request) : undefined
    const found = second(40)
    await expect(found).rejects.toThrow(/closed, with "Paper Boat"/)
    expect(await site()).toMatchObject({ isOpen: false })
    // Only the one that failed has to be published again
    expect(await shown()).not.toBeNull()
    expect(await shown(OTHER)).toBeNull()
    place.instead = undefined
    await put()
    expect(await site()).toMatchObject({ isOpen: true })
  })

  it('is tried as well before the first one is uploaded', async () => {
    await put()
    await second()
    place.gate = 'gate-2'
    said = []
    // Open for all but what was made up
    place.instead = (request) =>
      request.url.includes(`/${OTHER}/`) ? open(request) : undefined
    await expect(put()).rejects.toThrow('of the videos there')
    expect(await site()).toMatchObject({ isOpen: false })
    expect(said).not.toContain('Uploading the review')
  })
})

describe('what goes wrong at the end', () => {
  const OTHER = 'boat-2'
  const second = (title = 'Second') => put(described(title), OTHER)
  const isLastLook = () => said.at(-1)?.startsWith('Trying once more')

  it('may be a way from the new video into another one', async () => {
    await put()
    place.instead = ({ url, headers }) =>
      isLastLook() &&
      headers.has('cookie') &&
      new URL(url).pathname === `/${BOAT}/review.json`
        ? new Response('{}')
        : undefined
    await expect(second()).rejects.toThrow('from one video into another')
  })

  it('is not that another video has the same title', async () => {
    await put()
    expect(await second(EMPTY.title)).toContain('is online')
    expect(await site()).toMatchObject({ isOpen: true })
  })

  it('takes only the new video offline if the line breaks', async () => {
    await put()
    const session = 'sessions/of-somebody'
    await place.kept.set(session, new Uint8Array(1), null)
    place.instead = ({ method, url }) => {
      if (isLastLook() && method === 'POST' && url.endsWith('/login'))
        throw noAnswer('review.test cannot be reached')
      return undefined
    }
    const broken = second()
    await expect(broken).rejects.toThrow('could not be tried to the end')
    await expect(broken).rejects.not.toThrow('not safe')
    expect(await shown(OTHER)).toBeNull()
    expect(await shown()).not.toBeNull()
    expect(await site()).toMatchObject({ isOpen: true })
    expect(await place.kept.list('sessions/')).toEqual([session])
  })

  it('is told although the place cannot be closed', async () => {
    await put()
    place.instead = (request) => (isLastLook() ? open(request) : undefined)
    place.kept.beforeWrite = (key) => {
      if (key === 'site') crash()
    }
    const found = second()
    await expect(found).rejects.toThrow('A stranger gets nothing')
    await expect(found).rejects.toThrow('withdraw --everything')
    await expect(found).rejects.not.toThrow('was closed')
    // The next one tries the gate from the start
    place.instead = undefined
    place.kept.beforeWrite = () => undefined
    said = []
    await second()
    expect(said).toContain('Trying to get in without an invitation')
  })

  it('does not come from an older package beside a broken update', async () => {
    await put()
    place.gate = 'gate-2'
    place.kept.beforeWrite = (key) => {
      if (key === 'site') crash()
    }
    await expect(second()).rejects.toThrow()
    place.kept.beforeWrite = () => undefined
    place.gate = 'gate-1'
    await second()
    expect(place.installed).toEqual(['gate-1', 'gate-2', 'gate-1'])
    expect(await site()).toMatchObject({ gate: 'gate-1', isOpen: true })
  })
})

it('lets nobody from the first video into the next one with its name', async () => {
  await put()
  await invite(inside(), { email: 's@e.st', name: 'S', isDirector: false })
  await takeAway(sectionOf(place.store, BOAT))
  const done = await put(described('Another'))
  expect(await peopleIn(inside())).toEqual([])
  expect(done).toContain('invited to "Paper Boat"')
})

describe('takeAway', () => {
  it('closes first and deletes then, and can be run again', async () => {
    await put()
    await invite(inside(), { email: 's@e.st', name: 'S', isDirector: false })
    const remove = place.kept.delete
    place.kept.delete = async () => {
      throw new Error('The line is dead')
    }
    await expect(takeAway(sectionOf(place.store, BOAT))).rejects.toThrow()
    expect(await shown()).toBeNull()
    place.kept.delete = remove
    await takeAway(sectionOf(place.store, BOAT))
    expect(await editions()).toEqual(new Set())
    expect(await inside().list('contents/')).toEqual([])
    expect(await peopleIn(inside())).toHaveLength(1)
    await put()
    expect(await shown()).not.toBeNull()
  })
})

describe('tryPlace', () => {
  it('leaves nothing there', async () => {
    await tryPlace({
      place,
      pages,
      keyFile: '/keys/mine.key',
      say: () => undefined,
    })
    expect(await place.kept.list('videos/')).toEqual([])
    expect(await place.kept.list('sessions/')).toEqual([])
  })

  it('is not for a place that people use', async () => {
    await put()
    const before = await now()
    await expect(
      tryPlace({
        place,
        pages,
        keyFile: '/keys/mine.key',
        say: () => undefined,
      })
    ).rejects.toThrow('nobody needs')
    expect(await now()).toEqual(before)
  })
})
