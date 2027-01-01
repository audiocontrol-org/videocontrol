import { mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openProject } from '@videocontrol/project'
import { afterEach, beforeEach, describe as group, expect, it } from 'vitest'
import {
  decide,
  lockOf,
  mapEntry,
  openOf,
  type Body,
} from '../../project/src/entries.fakes'
import { describe } from '@/review'
import {
  BEGUN,
  fakeVideo,
  scene,
  shot,
  writeReview,
  type FakeVideo,
} from '@/review.fakes'
import type { Scene } from '@/view'

let video: FakeVideo
beforeEach(() => {
  video = fakeVideo()
})
afterEach(() => rmSync(video.folder, { recursive: true, force: true }))

const PAPER = 'directions/Cut paper'
const INTRO = ['story/Intro', 'storyboard/Intro', 'renders/Intro']
const made = (...stops: string[]) =>
  Object.fromEntries(stops.map((stop) => [stop, { file: 'a.png', after: 4 }]))
const work = (parts: object) =>
  video.write('agreements/work.json', {
    ...{ here: null, made: {}, findings: {} },
    ...parts,
  })
const review = async () => (await describe(video.folder)).review
const scenes = async (): Promise<readonly Scene[]> =>
  (await review()).acts.flatMap((act) => act.scenes)
const begin = (...bodies: Body[]) => {
  writeReview(video)
  video.record(...BEGUN, ...bodies)
}

group('the state of a scene', () => {
  const states = async () => (await scenes()).map(({ state }) => state)

  it('comes from what is made and locked', async () => {
    begin()
    expect(await states()).toEqual(['planned', 'planned'])
    work({ made: made('storyboard/Intro', 'renders/Verse 1') })
    expect(await states()).toEqual(['sketched', 'review'])
    begin(lockOf(...INTRO))
    expect(await states()).toEqual(['locked', 'review'])
  })

  it('is open again as soon as one of its stops is, if it is drawn', async () => {
    begin(lockOf(...INTRO), openOf(PAPER))
    work({ made: made('renders/Verse 1') })
    expect(await scenes()).toMatchObject([
      { state: 'opened', finding: 'The story: not looked at yet' },
      { state: 'opened' },
    ])
    begin(lockOf(...INTRO), openOf('renders/Intro'))
    expect(await scenes()).toMatchObject([
      { state: 'opened', finding: 'The video: open again' },
      { state: 'review', finding: undefined },
    ])
    work({ here: 'renders/Intro' })
    expect((await scenes())[0].finding).toBe('The video: we are here')
    begin(lockOf('story/Verse 1'), openOf('story/Verse 1'))
    work({})
    expect(await states()).toEqual(['planned', 'planned'])
  })
})

group('scenes and shots', () => {
  it('must be the same as in the story on the map', async () => {
    begin()
    const intro = scene('Intro', 0, 10)
    video.write('review/acts.json', [{ name: null, scenes: [intro] }])
    await expect(review()).rejects.toThrow(/"Verse 1".*no scene/)
    video.write('review/acts.json', [
      { name: null, scenes: [intro, scene('Storm', 10, 20)] },
    ])
    await expect(review()).rejects.toThrow(/"Storm".*not in the story/)
  })

  it('must follow each other', async () => {
    begin()
    const two = (from: number, to: number) =>
      video.write('review/acts.json', [
        { name: null, scenes: [scene('Intro', 0, 10)] },
        { name: null, scenes: [scene('Verse 1', from, to)] },
      ])
    two(9, 20)
    await expect(review()).rejects.toThrow(/"Verse 1" begins before "Intro"/)
    two(20, 20)
    await expect(review()).rejects.toThrow(/"Verse 1" ends before/)
  })

  it('has each shot in the scene where it begins, if the video shows it', async () => {
    begin()
    expect((await scenes()).flatMap(({ shots }) => shots)).toEqual([])
    video.write('review/shots.json', [
      shot('dawn', 0, 12),
      shot('boat', 12, 20),
      shot('words', 20, 30),
    ])
    await video.keep(0, 20)
    expect(
      (await scenes()).map(({ shots }) => shots.map(({ name }) => name))
    ).toEqual([['dawn'], ['boat']])
    expect((await review()).video).toMatchObject({ from: 0, to: 20 })
  })

  it('allows for a video that begins in the middle of the song', async () => {
    begin()
    await video.keep(15, 30)
    const { review: found, files, shown } = await describe(video.folder)
    expect(found.video).toMatchObject({ from: 15, to: 30 })
    expect(found.length).toBe(30)
    expect(shown?.times).toEqual([21])
    const [words] = found.acts[1].scenes[0].shots
    expect(words).toMatchObject({ name: 'words', from: 20, still: 21 })
    expect(files.get(words.picture)).toMatch(/21\.jpg$/)
  })

  it('shows the newest video, and knows how long the song is without it', async () => {
    begin()
    await video.keep(0, 10)
    await video.keep(0, 20)
    expect(await review()).toMatchObject({
      ...{ video: { from: 0, to: 20 }, length: 30 },
    })
  })

  it('refuses a still outside of its shot, and a shot without a scene', async () => {
    begin()
    video.write('review/shots.json', [{ ...shot('dawn', 0, 10), still: 10 }])
    await expect(review()).rejects.toThrow(/still of "dawn"/)
    video.write('review/shots.json', [shot('late', 30, 40)])
    await expect(review()).rejects.toThrow(/"late" begins at 30/)
  })
})

group('what is open again', () => {
  const thinner: Body = { ...lockOf(PAPER), holds: ['Torn paper'] }

  it('says who opened what, and what held before', async () => {
    begin(lockOf(...INTRO), openOf(PAPER))
    const [opening, ...others] = (await review()).openings
    expect(others).toEqual([])
    expect(opening).toMatchObject({
      ...{ entry: 6, what: 'Cut paper', isNew: false },
      ...{ words: 'Yes, like that.', before: ['Cut paper'], now: [] },
      ...{ done: 0, all: 4 },
    })
    expect(opening.findings).toMatchObject([
      { found: 'opened', things: [{ name: 'Cut paper' }] },
      {
        found: 'examine',
        things: [
          { name: 'Intro, story' },
          { name: 'Intro, still' },
          { name: 'Intro, video' },
        ],
      },
    ])
  })

  it('goes on after the lock, with what was found for each', async () => {
    begin(
      lockOf('story/Intro', 'story/Verse 1', ...INTRO.slice(1)),
      ...[openOf(PAPER), thinner]
    )
    await video.keep(0, 30)
    const finding = (fits: boolean, why: string) => ({ about: 7, fits, why })
    work({
      here: 'renders/Intro',
      findings: {
        'story/Intro': finding(true, 'The same happens'),
        'story/Verse 1': finding(true, 'The same happens'),
        'storyboard/Intro': finding(false, 'Its edges are clean'),
      },
    })
    const [opening] = (await review()).openings
    expect(opening).toMatchObject({
      ...{ entry: 7, before: ['Cut paper'], now: ['Torn paper'] },
      ...{ done: 3, all: 4 },
    })
    expect(opening.findings).toEqual([
      {
        found: 'change',
        things: [
          {
            name: 'Intro, still',
            why: 'Its edges are clean',
            picture: 'still-1.jpg',
          },
        ],
      },
      { found: 'here', things: [expect.objectContaining({})] },
      {
        found: 'fits',
        things: [
          expect.objectContaining({
            name: 'All 2 scenes, story',
            why: 'The same happens',
          }),
        ],
      },
    ])
  })

  it('has what was made anew, and not what was made for the first time', async () => {
    const anew = (...stops: string[]) =>
      work({
        made: Object.fromEntries(
          stops.map((stop) => [stop, { file: 'a.png', after: 99 }])
        ),
      })
    begin(lockOf('story/Intro', 'story/Verse 1'))
    anew('storyboard/Verse 1')
    expect((await review()).openings).toEqual([])
    begin(lockOf(...INTRO), openOf(PAPER), thinner)
    anew('storyboard/Intro', 'storyboard/Verse 1')
    const [{ done, all, findings }] = (await review()).openings
    expect([done, all]).toEqual([1, 3])
    expect(findings).toMatchObject([
      { found: 'made', things: [{ name: 'Intro, still' }] },
      { found: 'examine' },
    ])
  })

  it('names only what is new in a lock that also takes what still fits', async () => {
    begin(...[lockOf(...INTRO, 'story/Verse 1'), openOf(PAPER), thinner], {
      ...lockOf('story/Intro', 'story/Verse 1'),
      ...{ holds: ['The boat sinks'], fits: { 'story/Verse 1': 'The same' } },
    })
    const [opening] = (await review()).openings
    expect(opening).toMatchObject({
      what: 'Intro, story',
      now: ['The boat sinks'],
    })
  })

  it('does not repeat what was said about an earlier change', async () => {
    const brief = 'concept/Brief'
    begin(
      mapEntry({ adds: [{ area: 'concept', name: 'Brief' }] }),
      ...[lockOf(brief), lockOf(PAPER), lockOf(...INTRO)],
      ...[openOf(PAPER), thinner, openOf(brief), lockOf(brief)],
      { ...thinner, holds: ['Torn twice'] }
    )
    const { openings } = await review()
    const { entries } = await openProject(video.folder)
    expect(openings.at(-1)).toMatchObject({
      ...{ what: 'Cut paper', at: entries.at(-1)?.at },
      ...{ before: ['Torn paper'], now: ['Torn twice'] },
    })
  })

  it('is not new if it was locked before without words', async () => {
    const render = { ...lockOf('renders/Intro'), holds: [] }
    begin(lockOf('story/Intro', 'storyboard/Intro'), render)
    expect((await review()).openings).toEqual([])
    begin(
      ...[lockOf('story/Intro', 'storyboard/Intro'), render],
      openOf('renders/Intro')
    )
    expect((await review()).openings).toMatchObject([
      { what: 'Intro, video', isNew: false, before: [] },
    ])
  })

  it('names a scene once, with all of its parts that are new', async () => {
    begin(...[lockOf(...INTRO), openOf('story/Intro')], {
      ...lockOf('story/Intro', 'storyboard/Intro'),
      holds: ['It sinks'],
    })
    expect((await review()).openings).toMatchObject([
      { what: 'Intro, story and still' },
    ])
  })

  it('is over when all is locked again', async () => {
    begin(openOf(PAPER), thinner)
    expect((await review()).openings).toEqual([])
    expect((await review()).agreed).toMatchObject([{ holds: ['Torn paper'] }])
  })

  it('names a decision that came late as new', async () => {
    begin(lockOf(...INTRO), decide('mast', null))
    expect((await review()).openings).toMatchObject([
      { what: 'mast', isNew: true, now: ['mast: Folded once'], all: 3 },
    ])
  })
})

group('a review', () => {
  it('can be at its beginning', async () => {
    video.write('review/review.json', { title: 'Paper Boat' })
    video.record()
    expect(await review()).toMatchObject({
      ...{ title: 'Paper Boat', stage: 'Kickoff', acts: [], length: 0 },
      ...{ video: undefined, openings: [], agreed: [], documents: [] },
    })
    expect((await review()).map).toHaveLength(7)
  })

  it('has to be started', async () => {
    video.record()
    await expect(review()).rejects.toThrow('videocontrol-review init')
  })

  it('has the story, if somebody has written it', async () => {
    begin()
    expect(await review()).not.toHaveProperty('story')
    const rest = { documents: [], assets: [], designs: [] }
    video.write('review/foundations.json', { story: 'story.md', ...rest })
    video.write('story.md', 'Two people fall.')
    expect(await review()).toMatchObject({ story: 'Two people fall.' })
    video.write('review/foundations.json', { story: '../other.md', ...rest })
    await expect(review()).rejects.toThrow('other.md')
  })

  it('shows documents and pictures that lie in the project', async () => {
    begin()
    const name = { name: 'The boat', alt: 'A boat', picture: 'art/boat.PNG' }
    const foundations = (picture: string) =>
      video.write('review/foundations.json', {
        documents: [{ name: 'The brief', file: 'brief.md' }],
        assets: [{ ...name, picture, what: 'Folded once' }],
        designs: [
          {
            ...{ about: 'The look', why: 'It is calm' },
            options: [{ ...name, fate: 'chosen' }],
          },
        ],
      })
    foundations('art/boat.PNG')
    video.write('brief.md', 'A calm song.')
    video.write('art/boat.PNG', 'picture')
    const { review: found, files } = await describe(video.folder)
    expect(found.documents).toMatchObject([{ text: 'A calm song.' }])
    expect(found.assets[0].picture).toMatch(/\.png$/)
    expect(files.get(found.assets[0].picture)).toMatch(/art\/boat\.PNG$/)
    const [design] = found.questions[0].designs
    expect('picture' in design && files.has(design.picture)).toBe(true)

    video.write('art/boat.tiff', 'picture')
    foundations('art/boat.tiff')
    await expect(review()).rejects.toThrow(/boat\.tiff.*\.png/)
    video.write('art/boat.html', 'picture')
    foundations('art/boat.html')
    await expect(review()).rejects.toThrow('boat.html')
    foundations('art/gone.png')
    await expect(review()).rejects.toThrow('art/gone.png')
    foundations('../boat.png')
    await expect(review()).rejects.toThrow('outside')
    foundations('/etc/hosts')
    await expect(review()).rejects.toThrow(/hosts/)
    mkdirSync(join(video.folder, 'links'))
    symlinkSync(tmpdir(), join(video.folder, 'links/out'))
    foundations('links/out')
    await expect(review()).rejects.toThrow('link that leads out')
  })
})

group('names', () => {
  it('belong to one scene and one shot, because comments use them', async () => {
    begin()
    video.write('review/shots.json', [
      shot('wide', 0, 10),
      shot('wide', 10, 20),
    ])
    await expect(review()).rejects.toThrow(
      'shots.json has "wide" more than once'
    )
    begin()
    video.write('review/acts.json', [
      {
        name: null,
        scenes: [
          scene('Intro', 0, 10),
          scene('Verse 1', 10, 20),
          scene('Intro', 20, 30),
        ],
      },
    ])
    await expect(review()).rejects.toThrow(
      'acts.json has "Intro" more than once'
    )
  })
})
