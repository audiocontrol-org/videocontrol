import { rmSync } from 'node:fs'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { comment, OARS, SAM } from '@/comments.fakes'
import { describe } from '@/review'
import { BEGUN, fakeVideo, writeReview, type FakeVideo } from '@/review.fakes'
import type { Seen } from '@/view'

const COMMENT = comment(1, SAM, { type: 'video' })

let video: FakeVideo
beforeEach(async () => {
  video = fakeVideo()
  writeReview(video)
  video.record(...BEGUN)
  await video.keep(0, 20)
  for (const name of ['old', 'torn', 'folded'])
    video.write(`art/${name}.png`, name)
  video.write('review/comments.json', [COMMENT])
})
afterEach(() => rmSync(video.folder, { recursive: true }))

const item = (id: string, rest: object = {}) => ({
  ...{ id, name: `About ${id}`, scenes: [], says: 'It changed.' },
  ...rest,
})
const picture = (name: string) => ({ picture: `art/${name}.png`, alt: name })
const round = (...items: object[]) => ({
  ...{ title: 'Oars', at: '2027-01-02', says: 'One change.', items },
})
const read = async (...rounds: object[]) => {
  video.write('review/rounds.json', rounds)
  const { review, files } = await describe(video.folder)
  return { rounds: review.rounds, files }
}

it('shows shots, sketches, how it was and what can be chosen', async () => {
  const { rounds, files } = await read(
    round(
      item('oars', {
        ...{ scenes: ['Intro'], shot: 'dawn', before: picture('old') },
        ...{ asks: 'Is it right?', answers: [1] },
      })
    ),
    round(
      item('storm', {
        options: ['torn', 'folded'].map((name) => ({
          ...{ name, ...picture(name) },
        })),
      })
    )
  )
  expect(rounds).toMatchObject([
    {
      number: 1,
      items: [
        {
          ...{ shot: 'dawn', asks: 'Is it right?' },
          answers: [COMMENT],
          now: { picture: 'still-1.jpg', alt: 'A picture of dawn' },
          before: { alt: 'old' },
        },
      ],
    },
    { number: 2, items: [{ now: undefined, options: [{}, {}] }] },
  ])
  const pictureOf = (seen: Seen | undefined) =>
    seen && 'picture' in seen ? seen.picture : ''
  const { before } = rounds[0].items[0]
  expect(files.get(pictureOf(before))).toMatch(/art\/old\.png$/)
  const options = rounds[1].items[0].options.map(pictureOf)
  expect(options.map((id) => files.get(id)?.replace(/.*art\//, ''))).toEqual([
    ...['torn.png', 'folded.png'],
  ])
})

it('has no picture of a shot that the video does not show', async () => {
  const { rounds } = await read(round(item('a', { shot: 'words' })))
  expect(rounds[0].items[0]).toMatchObject({ shot: 'words', now: undefined })
})

it('refuses to lose what a comment is about', async () => {
  const oars = round(item('oars'))
  video.write('review/comments.json', [comment(1, SAM, OARS)])
  await expect(read(oars)).resolves.toBeDefined()
  for (const changed of [[], [round(item('sail'))], [round(item('a')), oars]])
    await expect(read(...changed)).rejects.toThrow(
      'comment 1 is about "oars" in round 1'
    )
})

it('refuses what is not there, by its name', async () => {
  for (const [wrong, says] of [
    [item('a', { scenes: ['Bridge'] }), '"a" names the scene "Bridge"'],
    [item('a', { shot: 'night' }), '"a" names the shot "night"'],
    [item('a', { answers: [2] }), '"a" answers the comment 2'],
    [
      item('a', { shot: 'dawn', sketch: picture('old') }),
      'a shot and a sketch',
    ],
    [item('a', { shot: 'dawn', before: picture('none') }), 'none.png'],
    [item('a', { before: picture('old') }), 'no shot or sketch of now'],
    [item('a', { options: [{ name: 'x', ...picture('old') }] }), 'options'],
    [
      item('a', {
        options: ['x', 'x'].map((name) => ({ name, ...picture('old') })),
      }),
      '"a" has two options "x"',
    ],
  ] as const)
    await expect(read(round(wrong))).rejects.toThrow(says)
  await expect(read(round(item('a'), item('a')))).rejects.toThrow(
    'round 1 has two items "a"'
  )
  await expect(read(round())).rejects.toThrow('rounds.json')
})

const scraps = (...ids: string[]) =>
  video.write('review/scrapbook.json', [
    {
      ...{ name: 'Ideas', at: '2027-01-02' },
      scraps: ids.map((id) => ({ id, name: `About ${id}`, text: id })),
    },
  ])

it('shows scraps in the place of pictures', async () => {
  scraps('now', 'then', 'one', 'two', 'other')
  const { rounds } = await read(
    round(
      item('oars', { sketch: { scrap: 'now' }, before: { scrap: 'then' } }),
      item('storm', {
        options: [
          { name: 'One', scrap: 'one' },
          { name: 'Two', scrap: 'two' },
          { name: 'Three', ...picture('torn') },
        ],
      })
    ),
    round(item('oars', { sketch: { scrap: 'now' } }))
  )
  const [oars, storm] = rounds[0].items
  expect(oars).toMatchObject({
    now: { scrap: 'now' },
    before: { scrap: 'then' },
  })
  expect(storm.options).toMatchObject([
    { name: 'One', scrap: 'one' },
    { name: 'Two', scrap: 'two' },
    { name: 'Three', alt: 'torn' },
  ])
  // The newest round is the one to go to
  const { review } = await describe(video.folder)
  const seen = review.scrapbook[0].scraps.map((one) => [one.id, one.namedIn])
  expect(Object.fromEntries(seen)).toEqual({
    now: { by: 'round', round: 2 },
    then: { by: 'round', round: 1 },
    one: { by: 'round', round: 1 },
    two: { by: 'round', round: 1 },
    other: undefined,
  })
})

it('says what is wrong with something to show', async () => {
  scraps('now')
  await expect(
    read(round(item('oars', { sketch: { scrap: 'gone' } })))
  ).rejects.toThrow(/rounds\.json: "oars".*"gone".*scrapbook\.json/)
  for (const sketch of [
    { scrap: 'now', ...picture('old') },
    { picture: 'art/old.png' },
    {},
  ])
    await expect(read(round(item('oars', { sketch })))).rejects.toThrow(
      /rounds\.json: "oars".*"picture" with its "alt", or a "scrap"/
    )
})

it('takes scraps for designs, and knows from there what became of them', async () => {
  scraps('one', 'two', 'other')
  video.write('review/foundations.json', {
    ...{ documents: [], assets: [] },
    designs: [
      {
        ...{ about: 'The look', why: 'It moves' },
        options: [
          { name: 'One', scrap: 'one', fate: 'chosen' },
          { name: 'Two', scrap: 'two', fate: 'not chosen' },
        ],
      },
    ],
  })
  const { review } = await describe(video.folder)
  expect(review.questions[0].designs).toMatchObject([
    { scrap: 'one', fate: 'chosen' },
    { scrap: 'two', fate: 'not chosen' },
  ])
  const [one, two, other] = review.scrapbook[0].scraps
  // Guests can open the foundations, too
  expect(one).toMatchObject({ fate: 'chosen', namedIn: { by: 'foundations' } })
  expect(two.fate).toBe('not chosen')
  expect([other.fate, other.namedIn]).toEqual([undefined, undefined])
})

it('makes a scene sketched once there is a still of it', async () => {
  const statesWith = async (...items: object[]) => {
    video.write('review/rounds.json', [round(...items)])
    const { acts } = (await describe(video.folder)).review
    return acts.flatMap((act) => act.scenes.map(({ state }) => state))
  }
  const words = item('words', { scenes: ['Intro'] })
  expect(await statesWith(words)).toEqual(['planned', 'planned'])
  const sketch = picture('torn')
  const still = item('still', { scenes: ['Intro'], sketch })
  expect(await statesWith(still)).toEqual(['sketched', 'planned'])
})
