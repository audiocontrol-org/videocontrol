import { expect, it } from 'vitest'
import { comment, ROBIN, SAM } from '@/comments.fakes'
import { toSend } from '@/scraps'
import { HIDDEN, SHOWN, WITH_SCRAPS } from '@/scraps.fakes'
import { reviewFor } from '@/scraps'
import type { About, Item, Review, Scrap } from '@/view'

const SECRET: About = { type: 'scrap', scrap: 'secret' }
const BOAT: About = { type: 'scrap', scrap: 'boat' }

it('gives the director everything, and guests only what is shown', () => {
  expect(reviewFor(ROBIN, WITH_SCRAPS)).toBe(WITH_SCRAPS)
  const { scrapbook, ...rest } = reviewFor(SAM, WITH_SCRAPS)
  expect(
    scrapbook.map(({ name, scraps }) => [name, scraps.map(({ id }) => id)])
  ).toEqual([['Boats', ['boat']]])
  const { scrapbook: _, ...before } = WITH_SCRAPS
  expect(rest).toEqual(before)
})

it('tells guests of no answer about something that they do not see', () => {
  const item: Item = {
    ...{ id: 'a', name: 'A', scenes: [], says: '', asks: undefined },
    ...{ shot: undefined, now: undefined, before: undefined, options: [] },
    ...{ element: undefined, decision: undefined },
    answers: [comment(1, ROBIN, SECRET), comment(2, SAM, BOAT)],
  }
  const review: Review = {
    ...WITH_SCRAPS,
    rounds: [{ number: 1, title: '', at: '', says: '', items: [item] }],
  }
  const [round] = reviewFor(SAM, review).rounds
  expect(round.items[0].answers.map(({ id }) => id)).toEqual([2])
})

it('sends only the files of what is shown', () => {
  const others = ['video.mp4', 'still-1.jpg']
  const files = new Map(
    [...others, ...SHOWN, ...HIDDEN].map((id) => [id, `/project/${id}`])
  )
  const sent = toSend({ review: WITH_SCRAPS, files })
  expect([...sent.files.keys()]).toEqual([...others, ...SHOWN])
  expect(JSON.stringify(sent.review)).not.toMatch(/secret|hush|lost/i)
})

it('refuses to send a round that shows something whose file is gone', () => {
  const [group] = WITH_SCRAPS.scrapbook
  const lost = {
    ...group.scraps[0],
    ...{ id: 'lost', name: 'The lost film' },
    is: { type: 'missing', path: 'review/scrapbook/lost.mp4' } as const,
  }
  const sending = (seen: Scrap['seen']) => () =>
    toSend({
      files: new Map(),
      review: {
        ...WITH_SCRAPS,
        scrapbook: [{ ...group, scraps: [{ ...lost, seen }] }],
      },
    })
  expect(sending({ by: 'round', round: 2 })).toThrow(
    /"The lost film" in round 2.*review\/scrapbook\/lost\.mp4/
  )
  expect(sending({ by: 'foundations' })).toThrow('"The lost film"')
  expect(sending({ by: 'director' })).not.toThrow()
  expect(sending(undefined)).not.toThrow()
})
