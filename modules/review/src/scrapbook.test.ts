import { rmSync } from 'node:fs'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { editionKey, readEdition } from '@/editions'
import { describe } from '@/review'
import { BEGUN, fakeVideo, writeReview, type FakeVideo } from '@/review.fakes'
import { encode } from '@/store'
import { fakeStore } from '@/store.fakes'
import { EMPTY } from '@/view.fakes'

let video: FakeVideo
beforeEach(() => {
  video = fakeVideo()
  writeReview(video)
  video.record(...BEGUN)
})
afterEach(() => rmSync(video.folder, { recursive: true, force: true }))

const scrapbook = async () => (await describe(video.folder)).review.scrapbook
const note = (id: string) => ({ id, name: `About ${id}`, text: 'Two boats?' })
const put = (...scraps: object[]) =>
  video.write('review/scrapbook.json', [
    { name: 'Boats', at: '2027-01-02', scraps },
  ])
const file = (name: string) => {
  const path = `review/scrapbook/${name}`
  video.write(path, name)
  return path
}

it('is empty where there is no list', async () => {
  expect(await scrapbook()).toEqual([])
})

it('shows the newest group first, and the scraps of each as they are listed', async () => {
  video.write('review/scrapbook.json', [
    { name: 'Boats', at: '2027-01-02', scraps: [note('b'), note('a')] },
    { name: 'Water', at: '2027-01-02', says: 'How it moves', scraps: [] },
  ])
  expect(await scrapbook()).toEqual([
    { name: 'Water', at: '2027-01-02', says: 'How it moves', scraps: [] },
    {
      ...{ name: 'Boats', at: '2027-01-02', says: undefined },
      scraps: ['b', 'a'].map((id) => ({
        ...{ id, name: `About ${id}`, note: undefined, seen: undefined },
        fate: undefined,
        is: { type: 'note', text: 'Two boats?' },
      })),
    },
  ])
})

it('has films, pictures and sounds, with all their files', async () => {
  const film = file('film.mp4')
  const still = file('film.jpg')
  const sketch = file('sketch.png')
  const hum = file('hum.mp3')
  put(
    { ...{ id: 'film', name: 'Film', file: film, still, length: 3 } },
    { ...{ id: 'sketch', name: 'Sketch', file: sketch, alt: 'A boat' } },
    { ...{ id: 'hum', name: 'Hum', file: hum, length: 2, loudness: [0, 100] } }
  )
  const { review, files } = await describe(video.folder)
  expect(review.scrapbook[0].scraps.map(({ is }) => is)).toEqual([
    {
      ...{ type: 'film', file: 'scrap-film.mp4', length: 3 },
      still: 'scrap-film.still.jpg',
    },
    { type: 'picture', file: 'scrap-sketch.png', alt: 'A boat' },
    { type: 'sound', file: 'scrap-hum.mp3', length: 2, loudness: [0, 100] },
  ])
  const placeOf = (id: string) => files.get(id)
  expect(placeOf('scrap-film.mp4')).toMatch(/film\.mp4$/)
  expect(placeOf('scrap-film.still.jpg')).toMatch(/film\.jpg$/)
  expect(placeOf('scrap-sketch.png')).toMatch(/sketch\.png$/)
  expect(placeOf('scrap-hum.mp3')).toMatch(/hum\.mp3$/)
})

it('says that a file is not here, and shows the rest', async () => {
  const [gone, there] = ['review/scrapbook/shore.jpg', file('boat.jpg')]
  put(
    { id: 'shore', name: 'Shore', file: gone, alt: 'A shore' },
    { id: 'boat', name: 'Boat', file: there, alt: 'A boat' }
  )
  expect((await scrapbook())[0].scraps).toMatchObject([
    { id: 'shore', is: { type: 'missing', path: gone } },
    { id: 'boat', is: { type: 'picture' } },
  ])
})

it('says so too if only the still of a film is gone', async () => {
  const still = 'review/scrapbook/film.jpg'
  const film = { id: 'film', name: 'Film', file: file('film.mp4'), length: 3 }
  put({ ...film, still })
  const { review, files } = await describe(video.folder)
  expect(review.scrapbook[0].scraps[0].is).toEqual({
    ...{ type: 'missing', path: still },
  })
  // Nothing that the page does not show can be asked for
  expect([...files.keys()]).toEqual([])
})

it('refuses what it cannot show, and says why', async () => {
  const picture = { id: 'boat', name: 'Boat', alt: 'A boat' }
  put({ ...picture, file: '../secret.jpg' })
  await expect(scrapbook()).rejects.toThrow(/lies outside of/)
  put({ ...picture, file: file('boat.psd') })
  await expect(scrapbook()).rejects.toThrow(/"boat".*boat\.psd.*mp4.*png.*mp3/)
  put({ id: 'boat', name: 'Boat', file: file('boat.jpg') })
  await expect(scrapbook()).rejects.toThrow(/"boat" has no "alt"/)
  put({ id: 'film', name: 'Film', file: file('film.mp4'), length: 3 })
  await expect(scrapbook()).rejects.toThrow(/"film" has no "still"/)
  put({ id: 'hum', name: 'Hum', file: file('hum.mp3'), length: 3 })
  await expect(scrapbook()).rejects.toThrow(/"hum" has no "loudness"/)
  put({ ...note('boat'), file: file('boat.jpg') })
  await expect(scrapbook()).rejects.toThrow(/scrapbook\.json/)
})

it('refuses two scraps with the same id, also in two groups', async () => {
  video.write('review/scrapbook.json', [
    { name: 'Boats', at: '2027-01-02', scraps: [note('a')] },
    { name: 'Water', at: '2027-01-03', scraps: [note('a')] },
  ])
  await expect(scrapbook()).rejects.toThrow(/two scraps "a"/)
})

it('changes nothing else', async () => {
  const rest = async () => {
    const { scrapbook: _, ...others } = (await describe(video.folder)).review
    return others
  }
  const before = await rest()
  put(note('a'))
  expect(await scrapbook()).toHaveLength(1)
  expect(await rest()).toEqual(before)
})

it('is empty in what was published before there were scrapbooks', async () => {
  const store = fakeStore()
  const { scrapbook: _, ...earlier } = EMPTY
  const kept = encode({ review: earlier, files: {} })
  await store.set(editionKey('one'), kept, null)
  expect((await readEdition(store, 'one'))?.review.scrapbook).toEqual([])
})
