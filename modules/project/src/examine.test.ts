import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { runIn } from '@/commands.fakes'
import { readRecord } from '@/entries'
import {
  decide,
  lockOf,
  mapEntry,
  openOf,
  propose,
  type Body,
} from '@/entries.fakes'

const SONG = 'kickoff/Song'
const [STORY, STILL, RENDER] = [
  'story/Intro',
  'storyboard/Intro',
  'renders/Intro',
]
const BEATS = mapEntry({
  adds: [
    { area: 'kickoff', name: 'Song' },
    { area: 'story', name: 'Intro' },
    { area: 'story', name: 'Verse' },
  ],
})
const locks = (...ids: string[]) => ({ ...lockOf(...ids), version: null })

let folder: string
const at = (name: string) => join(folder, name)
const command = async (status: number, ...args: string[]) => {
  const outcome = await runIn(folder, args)
  expect(outcome).toMatchObject({ status })
  return outcome.all
}
const record = (body: Body, status = 0) => {
  const said = { heard: 'chat', words: 'Yes.', why: null }
  writeFileSync(at('entry.json'), JSON.stringify({ ...body, ...said }))
  return command(status, 'record', 'entry.json')
}
const lastEntry = () => {
  const file = 'agreements/decisions.json'
  return readRecord(readFileSync(at(file), 'utf8'), file).entries.at(-1)
}
const fits = (id: string, status = 0) =>
  command(status, 'examine', id, '--fits', `${id} is not about it`)

/** Entry 1 is the map, 2 locks the song and the intro. */
beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'examine-'))
  await command(0, 'init', '--open', 'no')
  await record(BEATS)
  await record(locks(SONG, STORY, STILL, RENDER))
  writeFileSync(at('intro.mp4'), 'The boat')
})
afterEach(() => rmSync(folder, { recursive: true }))

it('locks nothing over a change that was not examined', async () => {
  await record(openOf(SONG))
  await record(locks(SONG))
  expect(await record(locks(STORY), 1)).toMatch(/has changed. Examine it/)
  await fits(STORY)
  await record(locks(STORY))
})

it('locks all that still fits with one yes, and keeps the reasons', async () => {
  await record(openOf(SONG))
  await record(locks(SONG))
  for (const id of [STORY, STILL, RENDER]) await fits(id)
  await record({ ...locks(STORY, STILL, RENDER), holds: [] })
  expect(lastEntry()).toMatchObject({
    fits: { [RENDER]: `${RENDER} is not about it` },
  })
  expect(await command(0, 'status')).toContain('- Renders: 1 of 2 locked')
  expect(await command(0, 'check')).toContain('Nothing is wrong')
})

it('examines from the bottom up', async () => {
  await record(openOf(SONG))
  expect(await fits(STORY, 1)).toMatch(/"kickoff\/Song", which is open/)
  await record(locks(SONG))
  expect(await fits(STILL, 1)).toMatch(/"story\/Intro", which is open/)
  await command(0, 'examine', STORY, '--changes', 'The words are new')
  expect(await fits(STILL, 1)).toMatch(/"story\/Intro", which is open/)
})

it('wants what has to change to be made anew first', async () => {
  await record(openOf(STORY))
  await record(locks(STORY))
  await command(0, 'examine', STILL, '--changes', 'The boat is gone')
  expect(await record(locks(STILL), 1)).toMatch(/not made anew/)
  await command(0, 'work', STILL, '--made', 'intro.mp4')
  await record(locks(STILL))
})

it('has a finding hold for one change only', async () => {
  await record(openOf(SONG))
  await record(locks(SONG))
  await fits(STORY)
  await record(openOf(SONG))
  await record(locks(SONG))
  expect(await record(locks(STORY), 1)).toMatch(/Examine it/)
})

it('examines what was made but never locked, and not what is still to come', async () => {
  const verse = 'story/Verse'
  await command(0, 'work', verse, '--made', 'intro.mp4')
  await record(openOf(SONG))
  await record(locks(SONG))
  expect(await record(locks(verse), 1)).toMatch(/Examine it/)
  await fits(verse)
  await record(locks(verse))
  expect(await fits('renders/Verse', 1)).toMatch(/nothing to examine/)
})

it('counts what is opened itself as changed, even if it was found to fit', async () => {
  await record(openOf(SONG, STILL))
  await record(locks(SONG))
  for (const id of [STORY, STILL]) await fits(id)
  await record(locks(STORY, STILL))
  expect(lastEntry()).toMatchObject({
    fits: { [STORY]: `${STORY} is not about it` },
  })
  expect(lastEntry()).not.toHaveProperty(['fits', STILL])
  expect(await record(locks(RENDER), 1)).toMatch(/Examine it/)
})

it('has no finding outlive something new below it in the same entry', async () => {
  await record(openOf(SONG))
  await record(locks(SONG))
  for (const id of [STORY, STILL]) await fits(id)
  await command(0, 'work', STORY, '--made', 'intro.mp4')
  expect(await record(locks(STORY, STILL), 1)).toMatch(
    /"storyboard\/Intro" was examined before "story\/Intro" was changed/
  )
  await record(locks(STORY))
  await fits(STILL)
  await record(locks(STILL))
})

it('takes a decision back only while nothing was made anew', async () => {
  const mast = 'directions/mast'
  await record({ type: 'stage', stage: 'discovery' })
  await record({ type: 'stage', stage: 'direction' })
  const look = { area: 'directions', name: 'Paper' } as const
  await record(mapEntry({ adds: [look] }))
  rmSync(at('agreements/lock-after-first-part.md'))
  await record({ ...lockOf('directions/Paper'), version: null })
  await record(propose('mast'))
  await record(decide('mast', 7))
  await record(openOf(mast))
  await command(0, 'work', STORY, '--made', 'intro.mp4')
  const stays = { ...decide('mast', 7), unchanged: true } as const
  expect(await record(stays, 1)).toMatch(/"story\/Intro" was made anew/)
})

it('takes an opening back only while nothing was made anew', async () => {
  const back: Body = { ...locks(SONG), holds: [], unchanged: true }
  await record(openOf(SONG))
  await record(back)
  expect(await command(0, 'status')).toContain('- Story: 1 of 2 locked')
  await record(openOf(SONG))
  await command(0, 'work', STILL, '--made', 'intro.mp4')
  expect(await record(back, 1)).toMatch(/"storyboard\/Intro" was made anew/)
})

it('shows what would open, and opens nothing', async () => {
  await command(0, 'work', 'story/Verse', '--made', 'intro.mp4')
  const text = await command(0, 'open', SONG)
  expect(text).toContain(`- ${RENDER}\n`)
  expect(text).toContain('- story/Verse (made, not locked yet)')
  expect(text).not.toContain('renders/Verse')
  expect(await command(0, 'status')).toContain('- Kickoff: locked')
  expect(await command(0, 'open', RENDER)).toContain('Nothing else opens')
  expect(await command(0, 'open', 'story/Verse')).toContain('is not locked')
})

it('tells how an element is changed after it was examined', async () => {
  for (const stage of ['discovery', 'direction'] as const)
    await record({ type: 'stage', stage })
  const look = { area: 'directions', name: 'Paper' } as const
  await record(mapEntry({ adds: [look] }))
  rmSync(at('agreements/lock-after-first-part.md'))
  const paper = { ...lockOf('directions/Paper'), version: null }
  await record(paper)
  await record(propose('mast'))
  await record(decide('mast', 7))
  await record(openOf('directions/Paper'))
  await record(paper)
  await command(0, 'examine', 'directions/mast', '--changes', 'Too thin')
  expect(await record(locks('directions/mast'), 1)).toMatch(
    /new "proposal".*"decision"/
  )
})

it('shows what a design would open that is not locked yet', async () => {
  await record(mapEntry({ adds: [{ area: 'directions', name: 'Paper' }] }))
  const text = await command(0, 'open', 'directions/Paper')
  const list = /is not locked[^]*Once it is locked[^]*- renders\/Intro/
  expect(text).toMatch(list)
  rmSync(at('agreements/change-fits-stage.md'))
  await record(propose('mast'))
  expect(await command(0, 'open', 'directions/mast')).toMatch(list)
})

it('asks for one finding and its reason', async () => {
  expect(await command(1, 'examine', STORY)).toContain('--changes')
  const both = ['--fits', 'yes', '--changes', 'no']
  expect(await command(1, 'examine', STORY, ...both)).toContain('--changes')
})
