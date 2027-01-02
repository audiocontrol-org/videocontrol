import { expect, it } from 'vitest'
import { comment, MIKA, OARS, ROBIN, SAM, STORM } from '@/comments.fakes'
import { commentsFor, hasWritten, standing, waiting } from '@/talk'
import { thumbsOf, wordsOf } from '@/thumbs'
import { EMPTY } from '@/view.fakes'

const like = { kind: 'like' } as const
const dislike = { kind: 'dislike' } as const
const back = { kind: 'taken back' } as const

const namesOf = (all: Parameters<typeof thumbsOf>[0]) => {
  const { like, dislike } = thumbsOf(all)
  return [like, dislike].map((people) => people.map(({ name }) => name))
}

it('counts the last thumb of each person', () => {
  const all = [
    comment(1, SAM, OARS, like),
    comment(2, MIKA, OARS, like),
    comment(3, SAM, OARS, dislike),
  ]
  expect(namesOf(all)).toEqual([['Mika'], ['Sam']])
  expect(standing(all).map(({ id }) => id)).toEqual([2, 3])
})

it('counts none that was taken back', () => {
  const all = [comment(1, SAM, OARS, like), comment(2, SAM, OARS, back)]
  expect(namesOf(all)).toEqual([[], []])
  expect(hasWritten(standing(all), SAM, OARS)).toBe(false)
  // Words are an answer as well
  const words = comment(3, SAM, OARS, { kind: 'text', text: 'Why?' })
  expect(hasWritten([...standing(all), words], SAM, OARS)).toBe(true)
})

it('reads a like with words from before as both', () => {
  const all = [
    comment(1, SAM, OARS, { ...like, text: 'It rows' }),
    comment(2, SAM, OARS, dislike),
  ]
  expect(namesOf(all.slice(0, 1))).toEqual([['Sam'], []])
  expect(namesOf(all)).toEqual([[], ['Sam']])
  // The words still stand
  expect(standing(all)).toEqual(all)
  expect(wordsOf(all).map(({ id }) => id)).toEqual([1])
})

it('gives what was said, the newest first', () => {
  const all = [
    comment(1, SAM, OARS, { kind: 'text', text: 'One' }),
    comment(2, SAM, OARS, like),
    comment(3, MIKA, OARS, { kind: 'problem' }),
    comment(4, MIKA, OARS, { kind: 'choice', option: 'Torn' }),
    comment(5, MIKA, OARS, { kind: 'nothing' }),
    comment(6, MIKA, OARS, back),
  ]
  expect(wordsOf(all).map(({ id }) => id)).toEqual([5, 3, 1])
})

it('keeps the others from somebody who took their thumb back', () => {
  const all = [comment(1, MIKA, OARS, dislike), comment(2, SAM, OARS, like)]
  const taken = [...all, comment(3, SAM, OARS, back)]
  expect(commentsFor(SAM, all, EMPTY).comments).toHaveLength(2)
  expect(commentsFor(SAM, taken, EMPTY)).toMatchObject({
    comments: [{ id: 3 }],
    hidden: [{ about: OARS, names: ['Mika'] }],
  })
  // Nobody is told of an answer that is gone
  expect(commentsFor(MIKA, [comment(1, SAM, STORM, back)], EMPTY)).toEqual({
    ...{ comments: [], hidden: [] },
  })
  expect(commentsFor(ROBIN, taken, EMPTY).hidden).toEqual([])
})

it('asks for no answer to a thumb that is gone', () => {
  const all = [
    comment(1, SAM, OARS, like),
    comment(2, SAM, OARS, dislike),
    comment(3, MIKA, OARS, like),
    comment(4, MIKA, OARS, back),
  ]
  expect(waiting(all, new Set()).map(({ id }) => id)).toEqual([2])
})
