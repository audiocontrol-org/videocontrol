import { rmSync } from 'node:fs'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { comment, OARS, SAM } from '@/comments.fakes'
import { describe } from '@/review'
import { BEGUN, fakeVideo, writeReview, type FakeVideo } from '@/review.fakes'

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
  const { before } = rounds[0].items[0]
  expect(files.get(before?.picture ?? '')).toMatch(/art\/old\.png$/)
  const options = rounds[1].items[0].options.map((one) => one.picture)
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
