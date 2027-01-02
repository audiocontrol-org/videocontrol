import { expect, it } from 'vitest'
import { comment, ROBIN, SAM } from '@/comments.fakes'
import { toSend } from '@/scraps'
import { HIDDEN, SHOWN, WITH_SCRAPS } from '@/scraps.fakes'
import { reviewFor } from '@/scraps'
import type { About, Item, Review, Scrap } from '@/view'

const SECRET: About = { type: 'scrap', scrap: 'secret' }
const BOAT: About = { type: 'scrap', scrap: 'boat' }

it('gives the director everything, and others all but what is kept', () => {
  expect(reviewFor(ROBIN, WITH_SCRAPS)).toBe(WITH_SCRAPS)
  const { scrapbook, ...rest } = reviewFor(SAM, WITH_SCRAPS)
  expect(
    scrapbook.map(({ name, scraps }) => [name, scraps.map(({ id }) => id)])
  ).toEqual([['Boats', ['boat']]])
  const { scrapbook: _, ...before } = WITH_SCRAPS
  expect(rest).toEqual(before)
})

it('tells others of no answer about something that they do not see', () => {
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
  expect(sent.missing).toEqual(['Lost'])
})

it('tells only the director online how much stayed at home', () => {
  const { review } = toSend({ review: WITH_SCRAPS, files: new Map() })
  expect(reviewFor(ROBIN, review).keptBack).toBe(2)
  expect(reviewFor(SAM, review).keptBack).toBe(0)
  // At home nothing is away
  expect(reviewFor(ROBIN, WITH_SCRAPS).keptBack).toBe(0)
})

it('refuses to send a round that shows something whose file is gone', () => {
  const [group] = WITH_SCRAPS.scrapbook
  const lost = {
    ...group.scraps[0],
    ...{ id: 'lost', name: 'The lost film', isKept: false },
    is: { type: 'missing', path: 'review/scrapbook/lost.mp4' } as const,
  }
  const sending = (namedIn: Scrap['namedIn']) => () =>
    toSend({
      files: new Map(),
      review: {
        ...WITH_SCRAPS,
        scrapbook: [{ ...group, scraps: [{ ...lost, namedIn }] }],
      },
    })
  expect(sending({ by: 'round', round: 2 })).toThrow(
    /"The lost film" is in round 2.*review\/scrapbook\/lost\.mp4/
  )
  expect(sending({ by: 'foundations' })).toThrow('"The lost film"')
  expect(sending(undefined)).not.toThrow()
})

it('gives others no address of what is kept from them', () => {
  const ids = [...SHOWN, ...HIDDEN, 'video.mp4']
  const addresses = Object.fromEntries(
    ids.map((id) => [id, `https://files.test/${id}`])
  )
  const seen = reviewFor(SAM, { ...WITH_SCRAPS, addresses }).addresses
  expect(Object.keys(seen ?? {})).toEqual([...SHOWN, 'video.mp4'])
  expect(reviewFor(SAM, WITH_SCRAPS)).not.toHaveProperty('addresses')
})
