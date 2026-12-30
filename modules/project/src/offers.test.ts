import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { runIn } from './commands.fakes'
import {
  lockOf,
  mapEntry,
  openOf,
  paper,
  propose,
  recordOf,
  toDirection,
  toDiscovery,
  type Body,
} from './entries.fakes'
import { openProject, recordPressed, type Pressed } from './index'

const AT = '2027-01-02T12:00:00.000Z'
const LOOK = 'directions/Cut paper'
const [STORY, STILL, RENDER] = [
  ...(['story/Intro', 'storyboard/Intro', 'renders/Intro'] as const),
]
const BEATS = mapEntry({
  adds: ['Intro', 'Verse'].map((name) => ({ area: 'story', name })),
})

let folder: string
async function run(...args: string[]): Promise<void> {
  const { status, all } = await runIn(folder, args)
  expect({ status, all }).toEqual({ status: 0, all })
}
async function record(...bodies: Body[]): Promise<void> {
  for (const body of bodies) {
    const said = { heard: 'chat', words: 'Yes.', why: null, ...body }
    writeFileSync(join(folder, 'entry.json'), JSON.stringify(said))
    await run('record', 'entry.json')
  }
}
const made = (...ids: string[]) =>
  ids.reduce(
    (before, id) => before.then(() => run('work', id, '--made', 'still.svg')),
    Promise.resolve()
  )
const lock = (...locks: string[]): Pressed => ({
  ...{ type: 'lock', words: 'Lock it', locks: [...locks] },
  ...{ holds: [], version: null },
})
const press = (pressed: Pressed) => recordPressed(folder, pressed, AT)
const offers = async () => (await openProject(folder)).offers

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'offers-'))
  writeFileSync(join(folder, 'still.svg'), '')
  // Without anything agreed, which has tests of its own
  mkdirSync(join(folder, 'agreements'))
  writeFileSync(
    join(folder, 'agreements/decisions.json'),
    JSON.stringify(recordOf([]))
  )
})
afterEach(() => rmSync(folder, { recursive: true }))

const begin = () =>
  record(toDiscovery, toDirection, paper, BEATS, {
    ...lockOf(LOOK),
    version: null,
  })

it('offers what was made for a scene together, and nothing before that', async () => {
  await begin()
  expect(await offers()).toEqual([])
  // A render cannot be locked before its still
  await made(STORY, RENDER)
  expect(await offers()).toEqual([
    { locks: [STORY], opens: [RENDER], isAgain: false },
  ])
  await made(STILL)
  const all = { locks: [STORY, STILL, RENDER], opens: [], isAgain: false }
  expect(await offers()).toEqual([all])
  await press(lock(...all.locks))
  expect(await offers()).toEqual([])
  const { state, entries } = await openProject(folder)
  expect(state.stops.filter(({ locked }) => locked)).toHaveLength(4)
  expect(entries.at(-1)).toMatchObject({
    ...{ heard: 'review', words: 'Lock it', why: null, at: AT },
  })
})

it('leaves the first lock of a design to the chat, where its words are said', async () => {
  await record(toDiscovery, toDirection, paper, BEATS)
  await made(LOOK, STORY)
  expect(await offers()).toEqual([])
})

it('offers together what was found to fit, and not what has to change', async () => {
  await begin()
  await made(STORY, STILL, RENDER)
  await press(lock(STORY, STILL, RENDER))
  await made('story/Verse')
  await press(lock('story/Verse'))
  await record(openOf(LOOK))
  expect(await offers()).toEqual([])
  await record({ ...lockOf(LOOK), version: null })
  expect(await offers()).toEqual([])
  await run('examine', STORY, '--fits', 'The same happens')
  await run('examine', 'story/Verse', '--fits', 'The same happens')
  await run('examine', STILL, '--changes', 'The old paper')
  expect(await offers()).toEqual([
    { locks: [STORY, 'story/Verse'], opens: [], isAgain: true },
  ])
  await press(lock(STORY, 'story/Verse'))
  expect(await offers()).toEqual([])
  await made(STILL)
  expect(await offers()).toEqual([
    // What was not made anew stays open, and has to be examined
    { locks: [STILL], opens: [RENDER], isAgain: false },
  ])
})

it('offers what was opened by itself once it was made anew', async () => {
  await begin()
  await made(STORY)
  await press(lock(STORY))
  await record(openOf(STORY))
  expect(await offers()).toEqual([])
  await made(STORY)
  expect(await offers()).toMatchObject([{ locks: [STORY] }])
})

it('leaves to the chat what is no scene, and what was opened by itself and still fits', async () => {
  await begin()
  await record(mapEntry({ adds: [{ area: 'concept', name: 'Brief' }] }))
  await made('concept/Brief')
  expect(await offers()).toEqual([])
  await record({
    type: 'lock',
    locks: ['concept/Brief'],
    holds: [],
    version: null,
  })
  await run('examine', LOOK, '--fits', 'Paper as before')
  await press(lock(LOOK))
  await made(STORY, STILL)
  await press(lock(STORY, STILL))
  await record(openOf(STORY), openOf(LOOK))
  await record({ ...lockOf(LOOK), version: null })
  await run('examine', STORY, '--fits', 'The same happens')
  // Its lock would open the still, and whoever opened it wants it different
  expect(await offers()).toEqual([])
})

it('says which proposal can be decided, and what that opens', async () => {
  await begin()
  await made(STORY)
  await press(lock(STORY))
  await record(propose('mast'))
  const first = (await openProject(folder)).entries.length
  const decidable = async () => [...(await openProject(folder)).decidable]
  expect(await decidable()).toEqual([[first, [STORY]]])
  await record(propose('mast'))
  // The newer one takes its place
  expect(await decidable()).toEqual([[first + 1, [STORY]]])
  await press({
    ...{ type: 'decision', words: 'Decide: twice', element: 'mast' },
    ...{ proposal: first + 1, decided: 'Twice', turnedDown: ['Once'] },
  })
  expect(await decidable()).toEqual([])
  expect(await offers()).toEqual([])
  const { state } = await openProject(folder)
  expect(state.elements.get('mast')?.decision).toMatchObject({
    decided: 'Twice',
  })
  // Opened again, it needs a new proposal and not the old one
  await record(openOf('directions/mast'))
  expect(await decidable()).toEqual([])
})

it('refuses the same as in the chat, and the mark of the page from a file', async () => {
  await begin()
  const file = () =>
    readFileSync(join(folder, 'agreements/decisions.json'), 'utf8')
  const before = file()
  await expect(press(lock(STILL))).rejects.toThrow('builds on')
  const entry = { ...lock(STORY), heard: 'review', why: null }
  writeFileSync(join(folder, 'entry.json'), JSON.stringify(entry))
  const { status, all } = await runIn(folder, ['record', 'entry.json'])
  expect({ status, all }).toEqual({
    ...{ status: 1, all: expect.stringContaining('presses a button') },
  })
  expect(file()).toBe(before)
})
