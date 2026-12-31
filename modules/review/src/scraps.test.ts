import { expect, it } from 'vitest'
import { comment, ROBIN, SAM } from '@/comments.fakes'
import { toSend } from '@/scraps'
import { HIDDEN, SHOWN, WITH_SCRAPS } from '@/scraps.fakes'
import { reviewFor } from '@/scraps'
import type { About, Item, Review } from '@/view'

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
