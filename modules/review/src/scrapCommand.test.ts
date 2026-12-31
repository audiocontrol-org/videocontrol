import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { runIn } from '@/commands.fakes'
import { comment, SAM } from '@/comments.fakes'
import { BEGUN, fakeVideo, writeReview, type FakeVideo } from '@/review.fakes'
import { describe } from '@/review'

let video: FakeVideo
beforeEach(() => {
  video = fakeVideo()
  writeReview(video)
  video.record(...BEGUN)
})
afterEach(() => rmSync(video.folder, { recursive: true }))

const scrap = (...args: string[]) => runIn(video.folder, ['scrap', ...args])
const here = (path: string) => join(video.folder, path)
const textOf = (path: string) => readFileSync(here(path), 'utf8')
const groups = async () => (await describe(video.folder)).review.scrapbook
const NOTE = ['--group', 'Boats', '--name', 'Two boats', '--text', 'Why not?']

it('begins a group today, and adds to one that is there', async () => {
  expect(await scrap(...NOTE)).toMatchObject({ status: 0, err: '' })
  await scrap('--group', 'Water', '--name', 'Still', '--text', 'No waves')
  await scrap('--group', 'Boats', '--name', 'No boat', '--text', 'Only paper')
  const today = new Date().toISOString().slice(0, 10)
  expect(await groups()).toMatchObject([
    { name: 'Water', at: today, scraps: [{ id: 'still' }] },
    { name: 'Boats', scraps: [{ id: 'two-boats' }, { id: 'no-boat' }] },
  ])
})

it('gives each an id of its own, and says which', async () => {
  expect((await scrap(...NOTE)).out).toContain('"two-boats"')
  expect((await scrap(...NOTE)).out).toContain('"two-boats-2"')
  // What somebody wrote about one that is gone is not about the new one
  video.write('review/comments.json', [
    comment(1, SAM, { type: 'scrap', scrap: 'two-boats-3' }),
  ])
  expect((await scrap(...NOTE)).out).toContain('"two-boats-4"')
  const other = ['--group', 'Boats', '--name', 'Ölé, ça va!', '--text', 'A']
  expect((await scrap(...other)).out).toContain('"ole-ca-va"')
  other[3] = '船'
  expect((await scrap(...other)).out).toContain('"scrap"')
})

it('copies a file, leaves it out of Git, and says so', async () => {
  video.write('sketch.PNG', 'a sketch')
  const { status, out } = await scrap(
    ...['--group', 'Boats', '--name', 'Sketch', '--file', 'sketch.PNG'],
    ...['--alt', 'A boat', '--note', 'Too neat']
  )
  expect(status).toBe(0)
  expect(out).toMatch(/in Git, but the file is not.*copy of review\/scrapbook/)
  expect(textOf('review/scrapbook/sketch.png')).toBe('a sketch')
  expect(textOf('.gitignore')).toContain('/review/scrapbook/\n')
  expect((await groups())[0].scraps).toMatchObject([
    { note: 'Too neat', is: { type: 'picture', alt: 'A boat' } },
  ])
  // A note has no file that could be lost
  expect((await scrap(...NOTE)).out).not.toContain('Git')
})

it('writes over no file that lies there already', async () => {
  video.write('review/scrapbook/sketch.png', 'an earlier one')
  video.write('new.png', 'a new one')
  const args = ['--group', 'Boats', '--name', 'Sketch', '--alt', 'A boat']
  await scrap(...args, '--file', 'new.png')
  expect(textOf('review/scrapbook/sketch.png')).toBe('an earlier one')
  expect(textOf('review/scrapbook/sketch-2.png')).toBe('a new one')
  // One that was put there by hand stays where it is
  await scrap(...args, '--file', 'review/scrapbook/sketch.png')
  expect((await groups())[0].scraps.map(({ id }) => id)).toEqual([
    ...['sketch-2', 'sketch'],
  ])
})

it('says what is missing, and writes nothing then', async () => {
  const args = ['--group', 'Boats', '--name', 'Sketch']
  const refused = async (...more: string[]) => {
    const { status, err } = await scrap(...args, ...more)
    expect(status).toBe(1)
    return err
  }
  expect(await refused()).toContain('--file or --text')
  expect(await refused('--file', 'a.png', '--text', 'A')).toContain(
    '--file or --text'
  )
  expect(await refused('--file', 'a.png', '--alt', 'A')).toMatch(/no .*a\.png/)
  video.write('a.png', 'a')
  expect(await refused('--file', 'a.png')).toContain('--alt')
  video.write('a.mov', 'a')
  // What editing programs and phones make
  expect(await refused('--file', 'a.mov')).toMatch(
    /\.mp4.*ffmpeg -i ".*a\.mov" -c:v libx264 .*new\.mp4/s
  )
  expect(await refused('--file', 'a.png', '--still', 'x')).toContain('--still')
  expect(existsSync(here('review/scrapbook.json'))).toBe(false)
  expect(existsSync(here('review/scrapbook'))).toBe(false)
})

it('says who sees it, and keeps it for the director if told to', async () => {
  const { out } = await scrap(...NOTE)
  expect(out).toMatch(/Everybody who is invited sees it.*--keep/)
  const kept = await scrap(...NOTE, '--keep')
  expect(kept.out).toContain('Only the director sees it')
  expect((await groups())[0].scraps).toMatchObject([
    { id: 'two-boats', isKept: false },
    { id: 'two-boats-2', isKept: true },
  ])
})
