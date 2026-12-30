import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runIn } from '@/commands.fakes'
import { mapEntry, recordOf, type Body } from '@/entries.fakes'
import { stateOf } from '@/state'
import { openProject } from '@/index'
import { mapOf, type Work } from '@/work'

const BEATS = mapEntry({
  adds: [
    { area: 'story', name: 'Intro' },
    { area: 'story', name: 'Chorus 1' },
  ],
})
const NOTHING: Work = { here: null, made: {} }
const INTRO = 'renders/Intro'

describe('mapOf', () => {
  const map = (work: Work, ...bodies: Body[]) =>
    mapOf(stateOf(recordOf(bodies), 'decisions.json').stops, work)
  const renders = (work: Work, ...bodies: Body[]) =>
    map(work, BEATS, ...bodies).at(-1)?.stops
  const settled = mapEntry({ settles: [INTRO] })

  it('always has the seven neighborhoods, in order', () => {
    expect(map(NOTHING).map(({ title }) => title)).toEqual([
      ...['Kickoff', 'Concept', 'Discovery', 'Design directions'],
      ...['Story', 'Storyboard', 'Renders'],
    ])
    expect(map(NOTHING).flatMap(({ stops }) => stops)).toEqual([])
  })

  it('says how far each stop is', () => {
    const work = { here: 'renders/Chorus 1', made: { [INTRO]: 'intro.mp4' } }
    expect(renders(NOTHING)).toMatchObject([
      { state: 'open', made: undefined },
      { state: 'open' },
    ])
    expect(renders(work)).toMatchObject([
      { id: INTRO, name: 'Intro', state: 'made', made: 'intro.mp4' },
      { state: 'here' },
    ])
  })

  it('takes the word of the director before our own progress', () => {
    const work = { here: INTRO, made: { [INTRO]: 'intro.mp4' } }
    expect(renders(work)?.[0]).toMatchObject({ state: 'here' })
    expect(renders(work, settled)?.[0]).toMatchObject({
      state: 'settled',
      made: 'intro.mp4',
    })
  })

  it('calls a stop added only until it is settled', () => {
    const later = mapEntry({ adds: [{ area: 'story', name: 'Ending' }] })
    const ending = mapEntry({ settles: ['renders/Ending'] })
    expect(renders(NOTHING, settled, later)?.[2]).toMatchObject({ added: true })
    expect(renders(NOTHING, settled, later, ending)?.[2]).toMatchObject({
      state: 'settled',
      added: false,
    })
  })

  it('leaves out what is no longer on the map', () => {
    const work = { here: INTRO, made: { [INTRO]: 'intro.mp4' } }
    const drops = mapEntry({ drops: ['story/Intro'] })
    expect(renders(work, drops)).toMatchObject([
      { name: 'Chorus 1', state: 'open' },
    ])
  })
})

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
      made: { 'renders/Intro': 'intro.mp4' },
    })
    expect(await command(0, 'check')).toContain('Nothing is wrong')
  })

  it('looks for what was made in the folder of the video', async () => {
    const args = ['work', INTRO, '--in', folder, '--made', 'intro.mp4']
    expect(await runIn(tmpdir(), args)).toMatchObject({ status: 0 })
    expect(work().made).toEqual({ [INTRO]: 'intro.mp4' })
  })

  it('shows in the status, and to the website', async () => {
    await command(0, 'work', 'renders/Chorus 1')
    expect(await command(0, 'status')).toContain(
      '- Renders: 0 of 2 settled. We are here: Chorus 1. To come: Intro\n'
    )
    const { map } = await openProject(folder)
    expect(map).toHaveLength(7)
    expect(map[6].stops[1]).toMatchObject({ name: 'Chorus 1', state: 'here' })
  })

  it('refuses a stop that is not on the map, and says which are', async () => {
    const said = await command(1, 'work', 'renders/Verse 9')
    expect(said).toContain('"renders/Intro", "renders/Chorus 1"')
    expect(said).not.toContain('story/Intro')
  })

  it('refuses a stop that is settled', async () => {
    await record(mapEntry({ settles: ['renders/Intro'] }))
    expect(await command(1, 'work', 'renders/Intro')).toMatch(
      /is settled. Reopen it first/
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
    const wrong = { here: 'renders/Verse 9', made: {} }
    writeFileSync(at(WORK), JSON.stringify(wrong))
    expect(await command(1, 'check')).toMatch(/work.json.*"renders\/Verse 9"/)
  })

  it('does not mind a stop that was dropped with its beat', async () => {
    await command(0, 'work', 'renders/Intro', '--made', 'intro.mp4')
    await record(mapEntry({ drops: ['story/Intro'] }))
    expect(await command(0, 'check')).toContain('Nothing is wrong')
  })
})
