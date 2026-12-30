import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runIn } from './commands.fakes'
import {
  lockOf,
  mapEntry,
  recordOf,
  toDirection,
  toDiscovery,
  type Body,
} from './entries.fakes'
import { stateOf } from './state'
import { openProject } from './index'
import { mapOf, type Work } from './work'

const BEATS = mapEntry({
  adds: [
    { area: 'story', name: 'Intro' },
    { area: 'story', name: 'Chorus 1' },
  ],
})
const NOTHING: Work = { here: null, made: {}, findings: {} }
const INTRO = 'renders/Intro'

describe('mapOf', () => {
  const map = (work: Work, ...bodies: Body[]) =>
    mapOf(stateOf(recordOf(bodies), 'decisions.json').stops, work)
  const renders = (work: Work, ...bodies: Body[]) =>
    map(work, BEATS, ...bodies).at(-1)?.stops
  const settled = lockOf('story/Intro', 'storyboard/Intro', INTRO)

  it('always has the seven neighborhoods, in order', () => {
    expect(map(NOTHING).map(({ title }) => title)).toEqual([
      ...['Kickoff', 'Concept', 'Discovery', 'Design directions'],
      ...['Story', 'Storyboard', 'Renders'],
    ])
    expect(map(NOTHING).flatMap(({ stops }) => stops)).toEqual([])
  })

  it('says how far each stop is', () => {
    const work = {
      ...{ here: 'renders/Chorus 1', findings: {} },
      made: { [INTRO]: { file: 'intro.mp4', after: 1 } },
    }
    expect(renders(NOTHING)).toMatchObject([
      { state: 'open', made: undefined },
      { state: 'open' },
    ])
    expect(renders(work)).toMatchObject([
      { id: INTRO, name: 'Intro', state: 'made', made: 'intro.mp4' },
      { state: 'open', here: true },
    ])
  })

  it('takes the word of the director before our own progress', () => {
    const work = {
      ...{ here: INTRO, findings: {} },
      made: { [INTRO]: { file: 'intro.mp4', after: 1 } },
    }
    expect(renders(work)?.[0]).toMatchObject({ here: true })
    expect(renders(work, settled)?.[0]).toMatchObject({
      ...{ state: 'locked', here: false },
      made: 'intro.mp4',
    })
  })

  it('calls a stop added only until it is locked', () => {
    const later = mapEntry({ adds: [{ area: 'story', name: 'Ending' }] })
    const ending = lockOf(
      ...['story/Ending', 'storyboard/Ending', 'renders/Ending']
    )
    expect(renders(NOTHING, settled, later)?.[2]).toMatchObject({ added: true })
    expect(renders(NOTHING, settled, later, ending)?.[2]).toMatchObject({
      state: 'locked',
      added: false,
    })
  })

  it('says why something that was examined still fits', () => {
    const thinner = { ...lockOf('directions/Paper'), version: null }
    const look = mapEntry({ adds: [{ area: 'directions', name: 'Paper' }] })
    const finding = { about: 5, fits: true, why: 'It is thin already' }
    const made = { [INTRO]: { file: 'intro.mp4', after: 1 } }
    const of = (findings: Work['findings']) =>
      renders(
        { here: null, made, findings },
        ...[toDiscovery, toDirection, look, thinner]
      )?.[0]
    expect(of({ [INTRO]: finding })).toMatchObject({
      ...{ state: 'fits', why: 'It is thin already' },
    })
    expect(of({})?.why).toBeUndefined()
  })

  it('leaves out what is no longer on the map', () => {
    const work = {
      ...{ here: INTRO, findings: {} },
      made: { [INTRO]: { file: 'intro.mp4', after: 1 } },
    }
    const drops = mapEntry({ drops: ['story/Intro'] })
    expect(renders(work, drops)).toMatchObject([
      { name: 'Chorus 1', state: 'open' },
    ])
  })
})

const lockIntro = {
  ...lockOf('story/Intro', 'storyboard/Intro', INTRO),
  ...{ version: null, holds: [] },
}

describe('the command "work"', () => {
  let folder: string
  const at = (name: string) => join(folder, name)
  const WORK = 'agreements/work.json'
  const work = () => JSON.parse(readFileSync(at(WORK), 'utf8'))
  const command = async (status: number, ...args: string[]) => {
    const outcome = await runIn(folder, args)
    expect(outcome).toMatchObject({ status })
    return outcome.all
  }
  const record = (body: Body) => {
    const said = { heard: 'chat', words: 'Yes.', why: null }
    writeFileSync(at('entry.json'), JSON.stringify({ ...body, ...said }))
    return command(0, 'record', 'entry.json')
  }

  beforeEach(async () => {
    folder = mkdtempSync(join(tmpdir(), 'work-'))
    await command(0, 'init', '--open', 'no')
    await record(BEATS)
    writeFileSync(at('intro.mp4'), 'The boat')
  })
  afterEach(() => rmSync(folder, { recursive: true }))

  it('keeps where the work is, and what is made', async () => {
    await command(0, 'work', 'renders/Intro', '--made', 'intro.mp4')
    await command(0, 'work', 'renders/Chorus 1')
    expect(work()).toEqual({
      here: 'renders/Chorus 1',
      made: { 'renders/Intro': { file: 'intro.mp4', after: 1 } },
      findings: {},
    })
    expect(await command(0, 'check')).toContain('Nothing is wrong')
  })

  it('looks for what was made in the folder of the video', async () => {
    const args = ['work', INTRO, '--in', folder, '--made', 'intro.mp4']
    expect(await runIn(tmpdir(), args)).toMatchObject({ status: 0 })
    expect(work().made).toMatchObject({ [INTRO]: { file: 'intro.mp4' } })
  })

  it('shows in the status, and to the website', async () => {
    await command(0, 'work', 'renders/Chorus 1')
    expect(await command(0, 'status')).toContain(
      '- Renders: 0 of 2 locked. We are here: Chorus 1. To come: Intro\n'
    )
    const { map } = await openProject(folder)
    expect(map).toHaveLength(7)
    expect(map[6].stops[1]).toMatchObject({ name: 'Chorus 1', here: true })
  })

  it('refuses a stop that is not on the map, and says which are', async () => {
    const said = await command(1, 'work', 'renders/Verse 9')
    expect(said).toContain('"renders/Intro", "renders/Chorus 1"')
    expect(said).not.toContain('story/Intro')
  })

  it('refuses a stop that is locked', async () => {
    await record(lockIntro)
    expect(await command(1, 'work', 'renders/Intro')).toMatch(
      /is locked. Open it first/
    )
  })

  it.each([
    ['is not there', 'verse.mp4', 'There is no'],
    ['lies above the video', tmpdir(), 'outside of'],
    ['lies beside the video', join(tmpdir(), 'other'), 'outside of'],
  ])('refuses what %s, and writes nothing', async (_, path, message) => {
    const said = await command(1, 'work', 'renders/Intro', '--made', path)
    expect(said).toContain(message)
    expect(() => work()).toThrow('ENOENT')
  })

  it('is about one video, not a project of several', async () => {
    rmSync(at('agreements'), { recursive: true })
    await command(0, 'init', '--many', '--open', 'no')
    expect(await command(0, 'status')).not.toContain('The map')
    expect((await openProject(folder)).map).toEqual([])
    expect(await command(1, 'work', 'renders/Intro')).toContain('--in')
  })

  it('has its file checked', async () => {
    writeFileSync(at(WORK), '{')
    expect(await command(1, 'check')).toContain('work.json')
    const wrong = { ...NOTHING, here: 'renders/Verse 9' }
    writeFileSync(at(WORK), JSON.stringify(wrong))
    expect(await command(1, 'check')).toMatch(/work.json.*"renders\/Verse 9"/)
    const finding = { about: 1, fits: true, why: 'It does' }
    const findings = { 'renders/Verse 8': finding }
    writeFileSync(at(WORK), JSON.stringify({ ...NOTHING, findings }))
    expect(await command(1, 'check')).toMatch(/work.json.*"renders\/Verse 8"/)
  })

  it('does not mind a stop that was dropped with its beat', async () => {
    await command(0, 'work', 'renders/Intro', '--made', 'intro.mp4')
    await record(mapEntry({ drops: ['story/Intro'] }))
    expect(await command(0, 'check')).toContain('Nothing is wrong')
  })
})
