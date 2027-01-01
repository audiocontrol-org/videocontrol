import { describe, expect, it } from 'vitest'
import { comment, MIKA, OARS, ROBIN, SAM, STORM } from '@/comments.fakes'
import { answersTo, commentsFor, waiting } from '@/talk'
import type { Account, Comment } from '@/view'
import { EMPTY } from '@/view.fakes'

const idsFor = (who: Account, all: readonly Comment[]) =>
  commentsFor(who, all, EMPTY).comments.map(({ id }) => id)
const chooses = (option: string | null) =>
  ({ kind: option === null ? 'neither' : 'choice', option }) as const

describe('who sees what', () => {
  const all = [
    comment(1, MIKA, OARS, { text: 'Like a machine' }),
    comment(2, MIKA, OARS, { text: 'And too fast' }),
    comment(3, ROBIN, STORM),
  ]

  it('keeps back what others wrote until one has written about it, too', () => {
    expect(commentsFor(SAM, all, EMPTY)).toEqual({
      comments: [],
      hidden: [
        { about: OARS, names: ['Mika'] },
        { about: STORM, names: ['Robin'] },
      ],
    })
    // Even who has nothing to say has answered
    const answered = [...all, comment(4, SAM, OARS, { kind: 'nothing' })]
    expect(idsFor(SAM, answered)).toEqual([1, 2, 4])
    expect(commentsFor(SAM, answered, EMPTY).hidden).toEqual([
      { about: STORM, names: ['Robin'] },
    ])
  })

  it('tells items of the same name in two rounds apart', () => {
    const later = comment(4, SAM, { type: 'item', round: 2, item: 'oars' })
    expect(idsFor(SAM, [...all, later])).toEqual([4])
  })

  it('shows the director everything', () => {
    expect(commentsFor(ROBIN, all, EMPTY)).toEqual({
      comments: all,
      hidden: [],
    })
  })
})

describe('a choice', () => {
  it('takes the place of the one that the same person made before', () => {
    const all = [
      comment(1, SAM, STORM, chooses('Torn')),
      comment(2, MIKA, STORM, chooses('Torn')),
      comment(3, SAM, STORM, { text: 'The moon is lovely' }),
      comment(4, SAM, STORM, chooses(null)),
      comment(5, SAM, OARS, chooses('Folded')),
      // Only another choice changes one
      comment(6, MIKA, STORM, { kind: 'question' }),
    ]
    expect(idsFor(ROBIN, all)).toEqual([2, 3, 4, 5, 6])
  })
})

describe('what waits', () => {
  it('is all that no answer names, without "nothing to add"', () => {
    const all = [
      comment(1, SAM, OARS),
      comment(2, MIKA, OARS, { kind: 'nothing' }),
      comment(3, MIKA, STORM),
    ]
    expect(waiting(all, new Set([1])).map(({ id }) => id)).toEqual([3])
  })
})

it('finds all items that answer a comment', () => {
  const item = (id: string, answers: readonly Comment[]) => ({
    ...{ id, name: id, scenes: [], says: '', answers, options: [] },
    ...{ asks: undefined, shot: undefined, now: undefined },
    ...{ before: undefined, element: undefined, decision: undefined },
  })
  const round = (number: number, items: ReturnType<typeof item>[]) => ({
    ...{ number, title: '', at: '', says: '', items },
  })
  const [one, two] = [comment(1, SAM, OARS), comment(2, MIKA, OARS)]
  const rounds = [
    round(1, [item('oars', [])]),
    round(2, [item('wind', [one]), item('moon', [two])]),
    round(3, [item('storm', [one])]),
  ]
  const found = (id: number) =>
    answersTo(rounds, id).map(({ round, item }) => [round.number, item.id])
  expect(found(1)).toEqual([
    [2, 'wind'],
    [3, 'storm'],
  ])
  expect(found(2)).toEqual([[2, 'moon']])
  expect(found(3)).toEqual([])
})
