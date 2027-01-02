import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fingerprintOf } from '@videocontrol/command'
import { afterAll, beforeEach, expect, it } from 'vitest'
import { clearPublic, mustBeAt, putPublic } from '@/publicFiles'
import { fakeFiles, type FakeFiles } from '@/publicFiles.fakes'
import { sectionOf } from '@/section'
import type { ReviewStore } from '@/store'
import { fakeStore } from '@/store.fakes'

const folder = mkdtempSync(join(tmpdir(), 'public-'))
afterAll(() => rmSync(folder, { recursive: true }))
const film = join(folder, 'film')
writeFileSync(film, 'a film')
const newer = join(folder, 'newer')
writeFileSync(newer, 'another film')

let files: FakeFiles
let section: ReviewStore
let other: ReviewStore
beforeEach(() => {
  files = fakeFiles()
  const store = fakeStore()
  section = sectionOf(store, 'boat')
  other = sectionOf(store, 'calm')
})

it('names files by a random folder and what is in them', async () => {
  const { 'video.mp4': at } = await putPublic(
    section,
    files,
    new Map([['video.mp4', film]])
  )
  expect(at).toMatch(/^https:\/\/files\.test\/[0-9a-f]{64}\/[0-9a-f]{64}\.mp4$/)
  expect(at).toContain(await fingerprintOf(film))
  expect([...files.kept.values()][0]).toMatchObject({ type: 'video/mp4' })
})

it('says nothing of the video in a name', async () => {
  await putPublic(section, files, new Map([['scrap-secret-plan.mp4', film]]))
  expect([...files.kept.keys()].join()).not.toMatch(/scrap|secret|plan/)
})

it('sends the same file only once, also for two ids', async () => {
  const both = new Map([
    ['a.mp4', film],
    ['b.mp4', film],
  ])
  await putPublic(section, files, both)
  await putPublic(section, files, both)
  expect(files.sent).toHaveLength(1)
})

it('gives each video a folder of its own', async () => {
  const one = await putPublic(section, files, new Map([['a.mp4', film]]))
  const two = await putPublic(other, files, new Map([['a.mp4', film]]))
  expect(one['a.mp4']).not.toBe(two['a.mp4'])
})

it('goes on where it broke off', async () => {
  files.beforePut = () => {
    if (files.sent.length === 1) throw new Error('The line is dead')
  }
  const both = new Map([
    ['a.mp4', film],
    ['b.mp4', newer],
  ])
  await expect(putPublic(section, files, both)).rejects.toThrow(
    'The line is dead'
  )
  files.beforePut = () => undefined
  await putPublic(section, files, both)
  expect(files.sent).toHaveLength(2)
})

it('deletes all but what is named, and only of this video', async () => {
  const mine = await putPublic(
    section,
    files,
    new Map([
      ['a.mp4', film],
      ['b.mp4', newer],
    ])
  )
  await putPublic(other, files, new Map([['a.mp4', film]]))
  await clearPublic(section, files, [mine['a.mp4']])
  expect(files.kept.size).toBe(2)
  await clearPublic(section, files, [])
  expect(files.kept.size).toBe(1)
  // Only the other one still needs its place
  await expect(mustBeAt(section, undefined)).resolves.toBeUndefined()
  await expect(mustBeAt(other, undefined)).rejects.toThrow('a bucket')
})
