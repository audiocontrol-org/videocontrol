import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { change, PIECE, readNow, withdraw } from '@/editions'
import { invite, peopleIn } from '@/people'
import { fakePlace, type FakePlace } from '@/publish.fakes'
import { publish, takeAway, tryPlace } from '@/publish'
import { comment, SAM } from '@/comments.fakes'
import { randomKey } from '@/hash'
import { EMPTY } from '@/view.fakes'
import { commentsIn, replace, takingInto } from '@/written'

const folder = mkdtempSync(join(tmpdir(), 'publish-'))
afterAll(() => rmSync(folder, { recursive: true }))
const film = join(folder, 'film')
writeFileSync(film, new Uint8Array(2 * PIECE + 5).fill(7))
const page = join(folder, 'index.html')
writeFileSync(page, 'the review page')
const pages = new Map([['index.html', page]])
const described = (title = EMPTY.title, length = 30) => ({
  review: { ...EMPTY, title, length },
  files: new Map([['video.mp4', film]]),
})

let place: FakePlace
let said: string[]
beforeEach(async () => {
  place = await fakePlace()
  said = []
})
const put = (what = described()) =>
  publish({
    described: what,
    place,
    pages,
    keyFile: '/keys/mine.key',
    say: (text) => void said.push(text),
  })
const now = () => readNow(place.kept)
const shown = async () => (await now())?.edition ?? null
const editions = async () =>
  new Set((await place.kept.list('editions/')).map((key) => key.split('/')[1]))

describe('publish', () => {
  it('installs, tries the place and shows the review', async () => {
    const done = await put()
    expect(place.installed).toEqual(['gate-1'])
    expect(await now()).toMatchObject({ gate: 'gate-1', takesComments: false })
    // The made-up one is gone again, and so is the made-up visitor
    expect([...(await editions())]).toEqual([await shown()])
    expect(await peopleIn(place.kept)).toEqual([])
    expect(done).toContain(place.address)
    expect(done).toContain('2.0 MB')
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
    const first = await shown()
    place.gate = 'gate-2'
    place.instead = (request) =>
      request.headers.has('range') ? new Response('all of it') : undefined
    await expect(put()).rejects.toThrow('A stranger gets nothing')
    expect(place.installed).toEqual(['gate-1', 'gate-2'])
    expect(await shown()).toBeNull()
    expect(first).not.toBeNull()
    expect(said.filter((text) => text.startsWith('Uploading'))).toHaveLength(1)
  })

  it('shows the earlier review again while a new one is uploaded', async () => {
    await put()
    const first = await shown()
    place.gate = 'gate-2'
    place.kept.beforeWrite = async (key) => {
      if (key.includes('/files/video.mp4/2'))
        throw new Error('The line is dead')
    }
    await expect(put()).rejects.toThrow('People see "Paper Boat"')
    expect(await now()).toMatchObject({ edition: first, gate: 'gate-2' })
  })

  it('keeps comments open, also behind a new gate', async () => {
    await put()
    const open = await now()
    if (!open) throw new Error('Nothing is shown')
    await change(place.kept, open.number, { ...open, takesComments: true })
    place.gate = 'gate-2'
    await put()
    expect(await now()).toMatchObject({ gate: 'gate-2', takesComments: true })
  })

  it('leaves no trial behind if that breaks off', async () => {
    place.kept.beforeWrite = async (key) => {
      if (key.startsWith('people/')) throw new Error('The line is dead')
    }
    await expect(put()).rejects.toThrow('Nobody sees anything')
    expect(await shown()).toBeNull()
  })

  it('goes on after a trial that was left there', async () => {
    const crash = () => {
      throw new Error('The line is dead')
    }
    place.kept.beforeWrite = async (key) => {
      if (key.startsWith('people/')) place.kept.beforeWrite = crash
    }
    await expect(put()).rejects.toThrow('Only a trial')
    expect(await shown()).not.toBeNull()
    place.kept.beforeWrite = () => undefined
    await put()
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
      if (!key.includes('/files/') || isDone) return
      isDone = true
      await withdraw(place.kept)
    }
    await expect(put()).rejects.toThrow('withdrawn or published')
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
    const written = async () => (await commentsIn(place.kept)).found
    await put()
    const { id: _, ...one } = comment(1, SAM, { type: 'video' })
    const taking = takingInto(place.kept, null)
    await taking.add({ ...one, key: randomKey() }, null)
    await takeAway(place.store)
    await expect(put(described('Another'))).rejects.toThrow('"Paper Boat"')
    // The same one again keeps what was said
    await put()
    expect(await written()).toHaveLength(1)
    await takeAway(place.store)
    const [found] = await written()
    await replace(place.kept, found, { state: 'fetched', number: 1 })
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
    place.instead = ({ url }) =>
      url.endsWith('/review.json') ? new Response('{}') : undefined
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
    expect(await shown()).toBeNull()
  })

  it('keeps those who are invited', async () => {
    await put()
    await invite(place.kept, { email: 's@e.st', name: 'S', isDirector: false })
    place.gate = 'gate-2'
    await put()
    expect(await peopleIn(place.kept)).toHaveLength(1)
  })
})

describe('takeAway', () => {
  it('closes first and deletes then, and can be run again', async () => {
    await put()
    await invite(place.kept, { email: 's@e.st', name: 'S', isDirector: false })
    const remove = place.kept.delete
    place.kept.delete = async () => {
      throw new Error('The line is dead')
    }
    await expect(takeAway(place.store)).rejects.toThrow()
    expect(await shown()).toBeNull()
    place.kept.delete = remove
    await takeAway(place.store)
    expect(await editions()).toEqual(new Set())
    expect(await peopleIn(place.kept)).toHaveLength(1)
    await put()
    expect(await shown()).not.toBeNull()
  })
})

describe('tryPlace', () => {
  it('leaves the place closed', async () => {
    await tryPlace({
      place,
      pages,
      keyFile: '/keys/mine.key',
      say: () => undefined,
    })
    expect(await shown()).toBeNull()
    expect(await editions()).toEqual(new Set())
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
    ).rejects.toThrow('withdraw')
    expect(await now()).toEqual(before)
  })
})
