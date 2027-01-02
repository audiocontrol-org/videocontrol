import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type { Part } from '@/answers'
import { chunksIn } from '@/bytes'
import {
  change,
  editionKey,
  PIECE,
  pieceKey,
  readNow,
  withdraw,
} from '@/editions'
import type { ReviewPlace } from '@/gate'
import { fakeFiles } from '@/publicFiles.fakes'
import { putReview } from '@/put'
import { fakeStore, type FakeStore } from '@/store.fakes'
import { storedPlace } from '@/stored'
import { encode } from '@/store'
import { EMPTY } from '@/view.fakes'

const folder = mkdtempSync(join(tmpdir(), 'put-'))
afterAll(() => rmSync(folder, { recursive: true }))

/** Two whole pieces and a little of a third, never the same twice in a row. */
const BYTES = Uint8Array.from(
  { length: 2 * PIECE + 100 },
  (_, index) => (index * 7 + Math.floor(index / 251)) % 256
)
const film = join(folder, 'film')
writeFileSync(film, BYTES)
const described = (title: string, path = film) => ({
  review: { ...EMPTY, title },
  files: new Map([['video.mp4', path]]),
})

const showing = (edition: string | null, before: string | null = null) => ({
  ...{ edition, before, takesComments: false },
})
let store: FakeStore
let first: string
let goesOn: boolean
beforeEach(async () => {
  store = fakeStore()
  goesOn = true
  first = await putReview(store, described('First'))
  expect(await change(store, 0, showing(first))).toBe(true)
})

async function open(): Promise<ReviewPlace> {
  const now = await readNow(store)
  if (!now) throw new Error('Nothing was published')
  return storedPlace({
    ...{ store, now },
    page: async () => undefined,
    mayGoOn: async () => goesOn,
  })
}
const titleNow = async () => (await (await open()).review())?.title
async function bytesOf(part?: Part, edition = first): Promise<Uint8Array> {
  const file = await (await open()).file('video.mp4', edition)
  if (!file) throw new Error('There is no such file')
  const chunks: Uint8Array[] = []
  for await (const chunk of chunksIn(file.read(part))) chunks.push(chunk)
  return Buffer.concat(chunks)
}

describe('a file in the store', () => {
  it('comes back exactly, whichever part is asked for', async () => {
    const end = BYTES.length - 1
    for (const [from, to] of [
      ...[
        [0, 0],
        [end, end],
        [0, end],
        [5, 10],
        [PIECE - 1, PIECE],
      ],
      ...[
        [PIECE, 2 * PIECE - 1],
        [PIECE - 3, 2 * PIECE + 3],
      ],
    ]) {
      const got = await bytesOf({ first: from, last: to })
      expect(Buffer.compare(got, BYTES.subarray(from, to + 1))).toBe(0)
    }
    expect(Buffer.compare(await bytesOf(), BYTES)).toBe(0)
  })

  it('is read only as far as it is needed', async () => {
    store.read.length = 0
    await bytesOf({ first: PIECE, last: PIECE + 5 })
    const pieces = store.read.filter((key) => key.startsWith('contents/'))
    expect(pieces).toHaveLength(1)
  })

  it('comes back from a review that was published with files of its own', async () => {
    const files = { 'video.mp4': BYTES.length }
    const review = { ...EMPTY, edition: 'old' }
    await store.set(editionKey('old'), encode({ review, files }), null)
    for (const piece of [0, 1, 2]) {
      const bytes = BYTES.subarray(piece * PIECE, (piece + 1) * PIECE)
      await store.set(pieceKey('old', 'video.mp4', piece), bytes, null)
    }
    await change(store, 1, showing('old'))
    expect(Buffer.compare(await bytesOf(undefined, 'old'), BYTES)).toBe(0)
  })

  it('breaks off before the next piece if somebody may not go on', async () => {
    const file = await (await open()).file('video.mp4', first)
    const reader = file?.read().getReader()
    expect((await reader?.read())?.value).toHaveLength(PIECE)
    goesOn = false
    await expect(
      (async () => {
        // One piece may be on its way already
        await reader?.read()
        await reader?.read()
      })()
    ).rejects.toThrow()
  })

  it('can be had only from the edition that is shown and the one before', async () => {
    const second = await putReview(store, described('Second'))
    const third = await putReview(store, described('Third'))
    const file = async (edition: string | null) =>
      (await open()).file('video.mp4', edition)
    expect(await file(first)).toBeDefined()
    expect(await file(second)).toBeUndefined()
    await change(store, 1, showing(second, first))
    expect(await file(first)).toBeDefined()
    expect(await file(second)).toBeDefined()
    await change(store, 2, showing(third, second))
    expect(await file(first)).toBeUndefined()
    expect(await file(null)).toBeUndefined()
    expect(await file('')).toBeUndefined()
  })

  it('is not there under another name', async () => {
    for (const id of ['other.mp4', 'toString', '../review.json', ''])
      expect(await (await open()).file(id, first)).toBeUndefined()
  })
})

describe('what is shown', () => {
  it('names its edition', async () => {
    const review = await (await open()).review()
    expect(review).toMatchObject({ title: 'First', edition: first })
  })

  it('stays whole wherever a new one breaks off', async () => {
    // What is there already is not sent again, so each try has a new film
    const newFilm = (number: number) => {
      const path = join(folder, `film-${number}`)
      writeFileSync(
        path,
        BYTES.map((byte) => (byte + number) % 256)
      )
      return described('Second', path)
    }
    let writes = 0
    store.beforeWrite = () => void (writes += 1)
    await putReview(store, newFilm(1))
    expect(writes).toBeGreaterThan(3)
    for (let last = 1; last <= writes; last += 1) {
      let count = 0
      store.beforeWrite = () => {
        count += 1
        if (count >= last) throw new Error('The line is dead')
      }
      await expect(putReview(store, newFilm(last + 1))).rejects.toThrow()
      expect(await titleNow()).toBe('First')
      expect(await bytesOf({ first: 0, last: 3 })).toHaveLength(4)
    }
  })

  it('does not change when a new one was only put there', async () => {
    await putReview(store, described('Second'))
    expect(await titleNow()).toBe('First')
  })

  it('changes only for who has seen the newest number', async () => {
    const second = await putReview(store, described('Second'))
    const third = await putReview(store, described('Third'))
    const both = await Promise.all([
      change(store, 1, showing(second, first)),
      change(store, 1, showing(third, first)),
    ])
    expect(both.filter(Boolean)).toHaveLength(1)
    expect(await titleNow()).toBe(both[0] ? 'Second' : 'Third')
    expect(await change(store, 1, showing(first))).toBe(false)
  })
})

describe('withdraw', () => {
  it('wins over an upload that ends later', async () => {
    let isWithdrawn = false
    store.beforeWrite = async () => {
      if (isWithdrawn) return
      isWithdrawn = true
      await withdraw(store)
    }
    const second = await putReview(store, described('Second'))
    expect(await change(store, 1, showing(second, first))).toBe(false)
    expect(await titleNow()).toBeUndefined()
    expect(await (await open()).file('video.mp4', first)).toBeUndefined()
  })

  it('wins over a change at the same moment', async () => {
    const second = await putReview(store, described('Second'))
    let isFaster = true
    store.beforeWrite = async (key) => {
      if (key !== 'now' || !isFaster) return
      isFaster = false
      expect(await change(store, 1, showing(second, first))).toBe(true)
    }
    await withdraw(store)
    expect(await titleNow()).toBeUndefined()
  })

  it('takes away the edition before, too', async () => {
    const second = await putReview(store, described('Second'))
    await change(store, 1, showing(second, first))
    await withdraw(store)
    for (const edition of [first, second])
      expect(await (await open()).file('video.mp4', edition)).toBeUndefined()
  })

  it('has nothing to do where nothing was published', async () => {
    const empty = fakeStore()
    await withdraw(empty)
    expect(await empty.list('')).toEqual([])
  })
})

it('has no file that lies elsewhere', async () => {
  const edition = await putReview(store, described('Second'), fakeFiles())
  await change(store, 1, showing(edition, first))
  const place = await open()
  expect(await place.file('video.mp4', edition)).toBeUndefined()
  // The one before was published without such a place
  expect((await place.file('video.mp4', first))?.size).toBe(BYTES.length)
})
