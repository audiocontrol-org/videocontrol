import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { PIECE, readEdition } from '@/editions'
import { fakeFiles } from '@/publicFiles.fakes'
import { putReview } from '@/put'
import { fakeStore, type FakeStore } from '@/store.fakes'
import { EMPTY } from '@/view.fakes'

const folder = mkdtempSync(join(tmpdir(), 'put-new-'))
afterAll(() => rmSync(folder, { recursive: true }))

/** A film of three pieces, each of them different. */
function film(name: string, start: number): string {
  const path = join(folder, name)
  const pieces = [0, 1, 2].map((piece) =>
    new Uint8Array(piece === 2 ? 5 : PIECE).fill(start + piece)
  )
  writeFileSync(path, Buffer.concat(pieces))
  return path
}
const first = film('first', 10)
const second = film('second', 20)

let store: FakeStore
let sent: string[]
beforeEach(() => {
  store = fakeStore()
  sent = []
  store.beforeWrite = (key) => void sent.push(key)
})
const put = (...films: string[]) =>
  putReview(store, {
    review: EMPTY,
    files: new Map(films.map((path, index) => [`film-${index}.mp4`, path])),
  })
const films = () => sent.filter((key) => !key.endsWith('/review.json'))

describe('putReview', () => {
  it('sends a file that is there already only once', async () => {
    await put(first)
    expect(films()).toHaveLength(3)
    sent = []
    await put(first, second)
    expect(films()).toHaveLength(3)
    sent = []
    await put(second, first)
    expect(films()).toEqual([])
  })

  it('sends only the part of a file that has changed', async () => {
    await put(first)
    sent = []
    const path = join(folder, 'changed')
    writeFileSync(
      path,
      Buffer.concat([
        new Uint8Array(PIECE).fill(10),
        new Uint8Array(PIECE).fill(99),
        new Uint8Array(5).fill(12),
      ])
    )
    await put(path)
    expect(films()).toHaveLength(1)
  })

  it('goes on where it broke off', async () => {
    store.beforeWrite = (key) => {
      sent.push(key)
      if (sent.length > 2) throw new Error('The line is dead')
    }
    await expect(put(first, second)).rejects.toThrow('The line is dead')
    const there = await store.list('')
    sent = []
    store.beforeWrite = (key) => void sent.push(key)
    await put(first, second)
    expect(there).not.toEqual([])
    expect(films()).toHaveLength(6 - there.length)
  })

  it('puts only the review into the store if files have another place', async () => {
    const files = new Map([['video.mp4', first]])
    const described = { review: EMPTY, files }
    const edition = await putReview(store, described, fakeFiles())
    const found = await readEdition(store, edition)
    expect(found?.review.addresses?.['video.mp4']).toMatch(
      /^https:\/\/files\.test\//
    )
    expect(found?.files).toEqual({ 'video.mp4': 2 * PIECE + 5 })
    expect(await store.list('contents/')).toEqual([])
  })
})
