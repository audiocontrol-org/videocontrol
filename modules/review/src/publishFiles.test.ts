/** Publishing a video whose files go to another place than the review. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { readEdition, readNow } from '@/editions'
import { BOAT } from '@/online.fakes'
import { fakeFiles, type FakeFiles } from '@/publicFiles.fakes'
import { takeAway } from '@/publish'
import { fakePlace, publishAt, type FakePlace } from '@/publish.fakes'
import { SHOWN, WITH_SCRAPS } from '@/scraps.fakes'
import { sectionOf } from '@/section'
import { clearShown, shareFilm } from '@/share'
import { EMPTY } from '@/view.fakes'

const folder = mkdtempSync(join(tmpdir(), 'publish-files-'))
afterAll(() => rmSync(folder, { recursive: true }))
const filmOf = (text: string): string => {
  const path = join(folder, text)
  writeFileSync(path, text)
  return path
}
const [first, second, third] = ['first', 'second', 'third'].map(filmOf)

let place: FakePlace
let files: FakeFiles
beforeEach(async () => {
  place = await fakePlace()
  files = fakeFiles()
})
const inside = () => sectionOf(place.kept, BOAT)
const now = () => readNow(inside())
const editionAt = async (which: 'edition' | 'before') =>
  readEdition(inside(), (await now())?.[which] ?? '')
const put = (path: string, at: FakeFiles | undefined = files) =>
  putWhole({ review: EMPTY, files: new Map([['video.mp4', path]]) }, at)
const putWhole = (
  described: Parameters<typeof publishAt>[1]['described'],
  at: FakeFiles | undefined = files
) =>
  publishAt(place, {
    ...{ described, files: at, pages: new Map(), say: () => undefined },
  })
const putWithout = (path: string) =>
  publishAt(place, {
    described: { review: EMPTY, files: new Map([['video.mp4', path]]) },
    ...{ pages: new Map(), say: () => undefined },
  })

it('sends files to their place, and the review to the store', async () => {
  expect(await put(first)).toContain('is online')
  expect(files.kept.size).toBe(1)
  expect(await inside().list('contents/')).toEqual([])
  const [key] = files.kept.keys()
  expect((await editionAt('edition'))?.review.addresses).toEqual({
    'video.mp4': `https://files.test/${key}`,
  })
})

it('shows nothing new if a file cannot be opened at its address', async () => {
  await put(first)
  const before = await now()
  files.ask = async () => new Response(null, { status: 503 })
  const broken = put(second)
  await expect(broken).rejects.toThrow(/https:\/\/files\.test\/.*503/)
  await expect(broken).rejects.toThrow('People see "Paper Boat"')
  expect(await now()).toEqual(before)
})

it('shows nothing new if an upload breaks off', async () => {
  await put(first)
  const before = await now()
  files.beforePut = () => {
    throw new Error('The line is dead')
  }
  await expect(put(second)).rejects.toThrow('The line is dead')
  expect(await now()).toEqual(before)
  files.beforePut = () => undefined
  await put(second)
  expect(files.sent).toHaveLength(2)
})

it('changes nothing at the place if the bucket does not answer', async () => {
  files.answers = false
  await expect(put(first)).rejects.toThrow('The bucket does not answer')
  expect(place.installed).toEqual([])
})

it('moves a video that was published without a place for files', async () => {
  await putWithout(first)
  await put(second)
  const before = await editionAt('before')
  expect(before?.pieces?.['video.mp4']).toHaveLength(1)
  expect(before?.review).not.toHaveProperty('addresses')
  // Whoever still watches that one can watch it to the end
  expect(await inside().list('contents/')).toHaveLength(1)
  expect((await editionAt('edition'))?.review.addresses).toBeDefined()
})

it('deletes files that no edition and no link names any more', async () => {
  for (const film of [first, second, third]) await put(film)
  expect(files.kept.size).toBe(2)
})

it('takes a scrap away at once that guests do not see any more', async () => {
  const scraps = SHOWN.map((id, index) => [id, [second, third][index]] as const)
  const video = ['video.mp4', first] as const
  await putWhole({ review: WITH_SCRAPS, files: new Map([video, ...scraps]) })
  expect(files.kept.size).toBe(3)
  await putWhole({ review: EMPTY, files: new Map([video]) })
  expect(files.kept.size).toBe(1)
  const before = (await editionAt('before'))?.review.addresses
  expect(Object.keys(before ?? {})).toEqual(['video.mp4'])
})

it('refuses to go on without the place where files are', async () => {
  await put(first)
  const before = await now()
  await expect(putWithout(second)).rejects.toThrow(/"files"/)
  expect(await now()).toEqual(before)
})

describe('a place for files that was changed', () => {
  const changes = {
    address: () => ({ ...files, address: 'https://moved.test' }),
    bucket: () => ({ ...files, id: 'another bucket' }),
  }
  const film = { title: 'x', version: 'v', picture: undefined }

  it.each(['address', 'bucket'] as const)(
    'is refused if the %s is another one, and nothing is deleted',
    async (what) => {
      await put(first)
      await shareFilm(inside(), { ...film, path: third }, files)
      const before = [await now(), [...files.kept.keys()]]
      const other = changes[what]()
      await expect(put(second, other)).rejects.toThrow('https://files.test')
      await expect(
        shareFilm(inside(), { ...film, path: second }, other)
      ).rejects.toThrow('https://files.test')
      await expect(clearShown(inside(), other)).rejects.toThrow('"files"')
      expect([await now(), [...files.kept.keys()]]).toEqual(before)
    }
  )

  it('leaves no file behind unnoticed when a video is withdrawn', async () => {
    await put(first)
    const other = changes.bucket()
    await expect(takeAway(inside(), other)).rejects.toThrow('still be opened')
    expect((await now())?.edition).toBeNull()
    await takeAway(inside(), files)
    expect(files.kept.size).toBe(0)
    await put(second, other)
  })

  it('is refused if pages could not show another video any more', async () => {
    await put(first)
    place.gate = 'gate-2'
    const described = {
      review: { ...EMPTY, title: 'Second' },
      files: new Map(),
    }
    const others = { described, name: 'boat-2', pages: new Map() }
    const say = () => undefined
    for (const at of [undefined, changes.address()])
      await expect(
        publishAt(place, { ...others, say, files: at })
      ).rejects.toThrow(/"Paper Boat" are at https:\/\/files\.test/)
    expect(place.installed).toEqual(['gate-1'])
    await publishAt(place, { ...others, say, files })
    expect(place.installed).toEqual(['gate-1', 'gate-2'])
  })
})
