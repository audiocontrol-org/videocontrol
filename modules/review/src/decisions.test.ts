import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { openProject, recordPressed } from '@videocontrol/project'
import { afterEach, beforeEach, expect, it } from 'vitest'
import {
  decide,
  lockOf,
  openOf,
  propose,
  type Body,
} from '../../project/src/entries.fakes'
import { renderTo } from '../../project/src/versions.fakes'
import { addComment } from '@/commentsFile'
import { comment, KEY, ROBIN, SAM } from '@/comments.fakes'
import { localPlace } from '@/drivers/local'
import { createGate } from '@/gate'
import { describe } from '@/review'
import { BEGUN, fakeVideo, writeReview, type FakeVideo } from '@/review.fakes'
import { roundsOnPage } from '@/talk'
import type { Account, Press, Shown } from '@/view'

const ORIGIN = 'http://review.test'
const STORY = 'story/Intro'
const INTRO = [STORY, 'storyboard/Intro', 'renders/Intro']

let video: FakeVideo
beforeEach(() => {
  video = fakeVideo()
  writeReview(video)
  for (const name of ['torn', 'folded']) video.write(`art/${name}.png`, name)
})
afterEach(() => rmSync(video.folder, { recursive: true }))

const begin = (...more: Body[]) => video.record(...BEGUN, ...more)
/** Says that these were made after the last entry. */
const make = (file: string, ...stops: string[]) =>
  video.write('agreements/work.json', {
    ...{ here: null, findings: {} },
    made: Object.fromEntries(stops.map((id) => [id, { file, after: 9 }])),
  })
const optionOf = (name: string) => ({
  ...{ name, picture: `art/${name.toLowerCase()}.png`, alt: name },
})
const storm = (rest: object = { proposal: 5 }) => ({
  ...{ title: 'The storm', at: '2027-01-02', says: 'One choice.' },
  items: [
    {
      ...{ id: 'storm', name: 'The storm', scenes: [], says: 'Two ways.' },
      options: [optionOf('Torn'), optionOf('Folded')],
      ...rest,
    },
  ],
})
const review = async () => (await describe(video.folder)).review
const entries = async () => (await openProject(video.folder)).entries

const ask = (who: Account, init?: RequestInit, path = '/review.json') =>
  createGate({
    login: { whoIs: async () => who },
    place: {
      ...localPlace(video.folder, async () => undefined),
      review,
      takes: {
        add: async (one) => {
          await addComment(video.folder, one)
          return 'kept'
        },
        async record(pressed) {
          await recordPressed(video.folder, pressed, '2027-01-02T12:00:00.000Z')
          return true
        },
      },
      file: async () => undefined,
      page: async () => undefined,
    },
  })(new Request(`${ORIGIN}${path}`, init), '')

/** What the page shows with a button, as it is now. */
async function markFor(what: Press): Promise<string> {
  const { lockable, rounds } = await review()
  const marked =
    what.type === 'lock'
      ? lockable.find(({ locks }) => locks.join() === what.locks.join())
      : rounds
          .flatMap(({ items }) => items)
          .find(({ decision }) => decision?.proposal === what.proposal)
          ?.decision
  return marked?.mark ?? 'unknown'
}

async function press(
  what: Press,
  {
    who = ROBIN,
    origin = ORIGIN,
    ...rest
  }: Record<string, unknown> & {
    who?: Account
    origin?: string
  } = {}
): Promise<Response> {
  const { entry, video: shown } = await review()
  const version = shown?.version ?? null
  const mark = await markFor(what)
  const body = JSON.stringify({ press: what, version, entry, mark, ...rest })
  const init = { method: 'POST', headers: { origin }, body }
  return ask(who, init, '/decisions')
}
const lock = (...locks: string[]): Press => ({ type: 'lock', locks })
const torn: Press = { type: 'decide', proposal: 5, option: 'Torn' }

it('locks what is offered, in the words of the button', async () => {
  begin()
  await video.keep(0, 20)
  make('video.mp4', ...INTRO)
  const { lockable } = await review()
  expect(lockable).toEqual([
    {
      ...{ locks: INTRO, title: 'Intro, story, still and video', opens: '' },
      ...{ isAgain: false, scene: 'Intro', mark: expect.any(String) },
    },
  ])
  const response = await press(lock(...INTRO))
  expect(response.status).toBe(200)
  // The page gets the new state at once
  const shown: Shown = await response.json()
  expect(shown.lockable).toEqual([])
  expect(shown.acts[0].scenes[0].state).toBe('locked')
  expect((await entries()).at(-1)).toMatchObject({
    ...{ type: 'lock', heard: 'review', locks: INTRO },
    words: 'Lock: Intro, story, still and video',
    version: shown.video?.version,
  })
})

it('offers only what the page shows', async () => {
  const titles = async () => (await review()).lockable.map(({ title }) => title)
  begin()
  // Nothing was kept, so there is no video to look at
  make('video.mp4', ...INTRO)
  expect(await titles()).toEqual([])
  make('story.md', STORY)
  expect(await titles()).toEqual(['Intro, story'])
  // The video shows another scene
  await video.keep(10, 30)
  make('video.mp4', ...INTRO)
  expect(await titles()).toEqual([])
  await video.keep(0, 20)
  expect(await titles()).toHaveLength(1)
  // It was rendered again, and the page still shows the one before
  await renderTo(join(video.folder, 'video.mp4'), 'another', {
    ...{ first: 0, count: 480, frameRate: 24 },
  })
  expect(await titles()).toEqual([])
})

it('decides between the options of a proposal, once', async () => {
  begin(lockOf(STORY), propose('waves'))
  // The number is that of the proposal
  const waves = { ...torn, proposal: 6 }
  video.write('review/rounds.json', [storm({ proposal: 6 })])
  const item = async () => (await review()).rounds[0].items[0]
  expect(await item()).toMatchObject({
    element: 'waves',
    decision: { proposal: 6, opens: 'Intro, story', decided: undefined },
  })
  expect((await press({ ...waves, option: 'Flat' })).status).toBe(409)
  expect((await press(waves)).status).toBe(200)
  expect((await entries()).at(-1)).toMatchObject({
    ...{ type: 'decision', element: 'waves', proposal: 6 },
    ...{ decided: 'Torn', turnedDown: ['Folded'], words: 'Decide: Torn' },
  })
  expect((await item()).decision).toEqual({
    ...{ proposal: 6, opens: undefined, mark: expect.any(String) },
    decided: { what: 'Torn', at: '2027-01-02T12:00:00.000Z' },
  })
  expect((await press({ ...waves, option: 'Folded' })).status).toBe(409)
  // Nobody else can choose there any more, and still write about it
  const about = { type: 'item', round: 1, item: 'storm' }
  const say = (kind: string, option: string | null) =>
    ask(
      SAM,
      {
        ...{ method: 'POST', headers: { origin: ORIGIN } },
        body: JSON.stringify({
          ...{ about, kind, option, text: '', version: null },
          ...{ edition: null, key: KEY },
        }),
      },
      '/comments'
    )
  expect((await say('choice', 'Folded')).status).toBe(409)
  expect((await say('like', null)).status).toBe(200)
})

it('shows what was decided in the chat, in the words that were written', async () => {
  begin(propose('waves'), decide('waves', 5))
  video.write('review/rounds.json', [storm()])
  expect((await review()).rounds[0].items[0].decision).toMatchObject({
    ...{ opens: undefined, decided: { what: 'Folded once' } },
  })
})

it('records nothing for others, or after a change that was not seen', async () => {
  begin(propose('waves'))
  video.write('review/rounds.json', [storm()])
  make('story.md', STORY)
  const refused = async (
    status: number,
    how: Parameters<typeof press>[1],
    what: Press = torn
  ) => {
    expect((await press(what, how)).status).toBe(status)
    expect(await entries()).toHaveLength(5)
  }
  await refused(403, { who: SAM })
  await refused(403, { who: { ...ROBIN, mayWrite: false } })
  await refused(403, { origin: 'http://elsewhere.test' })
  await refused(409, { entry: 4 })
  await refused(409, { version: 'version-2' })
  await refused(400, { words: 'Yes' })
  await refused(409, {}, lock('storyboard/Intro'))
  await refused(409, {}, lock(STORY, 'renders/Intro'))
  await refused(409, {}, lock())
  expect((await press(torn)).status).toBe(200)
})

it('records nothing if what stood beside the button is not the same any more', async () => {
  begin(propose('waves'))
  video.write('review/rounds.json', [storm()])
  video.write('story.md', 'The boat leaves')
  make('story.md', STORY)
  const before = {
    lock: await markFor(lock(STORY)),
    torn: await markFor(torn),
  }
  // Something else can change meanwhile
  video.write('art/other.png', 'other')
  expect(await markFor(torn)).toBe(before.torn)
  const [first] = storm().items
  const told = { ...storm(), items: [{ ...first, says: 'One way.' }] }
  video.write('review/rounds.json', [told])
  expect(await markFor(torn)).not.toBe(before.torn)
  video.write('review/rounds.json', [storm()])
  video.write('story.md', 'The boat stays at home')
  video.write('art/torn.png', 'another picture')
  for (const [what, mark] of [
    [lock(STORY), before.lock],
    [torn, before.torn],
  ] as const)
    expect((await press(what, { mark })).status).toBe(409)
  expect(await entries()).toHaveLength(5)
  expect((await press(torn)).status).toBe(200)
})

it('records nothing if a film was replaced after somebody saw it', async () => {
  begin(propose('waves'))
  const film = 'review/scrapbook/torn.mp4'
  const scrap = { id: 'torn', name: 'Torn', file: film, length: 3 }
  video.write(film, 'one film')
  video.write('review/scrapbook/torn.jpg', 'its still')
  const still = 'review/scrapbook/torn.jpg'
  video.write('review/scrapbook.json', [
    { name: 'Ideas', at: '2027-01-02', scraps: [{ ...scrap, still }] },
  ])
  const options = [{ name: 'Torn', scrap: 'torn' }, optionOf('Folded')]
  video.write('review/rounds.json', [storm({ proposal: 5, options })])
  const before = await markFor(torn)
  expect(await markFor(torn)).toBe(before)
  video.write(film, 'another film')
  expect((await press(torn, { mark: before })).status).toBe(409)
  expect((await press(torn)).status).toBe(200)
})

it('refuses a round with a proposal that is not there, or without options', async () => {
  begin(propose('waves'))
  video.write('review/rounds.json', [storm({ proposal: 4 })])
  await expect(review()).rejects.toThrow('entry 4, which is no proposal')
  video.write('review/rounds.json', [
    storm({ proposal: 5, options: undefined }),
  ])
  await expect(review()).rejects.toThrow('has no options')
  video.write('review/rounds.json', [storm(), storm()])
  await expect(review()).rejects.toThrow('entry 5 belongs to two items')
})

it('locks again what still fits, whatever the video shows', async () => {
  const again = lockOf('directions/Cut paper')
  begin(lockOf(STORY), openOf('directions/Cut paper'), again)
  video.write('agreements/work.json', {
    ...{ here: null, made: {} },
    findings: { [STORY]: { about: 7, fits: true, why: 'The same happens' } },
  })
  expect((await review()).lockable).toMatchObject([
    { title: 'Intro, story', isAgain: true },
  ])
  expect((await press(lock(STORY))).status).toBe(200)
  expect((await entries()).at(-1)).toMatchObject({
    words: 'Lock again: Intro, story',
  })
})

it('keeps a round out of the archive until it is decided', async () => {
  begin(propose('waves'))
  video.write('review/rounds.json', [storm(), storm({}), storm({})])
  const onPage = async () =>
    roundsOnPage((await review()).rounds).map(({ number }) => number)
  expect(await onPage()).toEqual([3, 2, 1])
  expect((await press(torn)).status).toBe(200)
  expect(await onPage()).toEqual([3, 2])
})

it('has everybody read the archive, and nobody write there', async () => {
  begin()
  const rounds = [storm({}), storm({}), storm({})]
  const about = { type: 'item', round: 1, item: 'storm' } as const
  video.write('review/rounds.json', rounds.slice(1))
  video.write('review/comments.json', [comment(1, ROBIN, about)])
  const forSam = async () => (await ask(SAM)).json()
  expect(await forSam()).toMatchObject({ comments: [], hidden: [{}] })
  video.write('review/rounds.json', rounds)
  expect(await forSam()).toMatchObject({ comments: [{ id: 1 }], hidden: [] })
  const like = {
    ...{ about, kind: 'like', option: null, text: '', version: null },
    ...{ edition: null, key: KEY },
  }
  const response = await ask(
    SAM,
    {
      ...{ method: 'POST', headers: { origin: ORIGIN } },
      body: JSON.stringify(like),
    },
    '/comments'
  )
  expect(response.status).toBe(409)
})
