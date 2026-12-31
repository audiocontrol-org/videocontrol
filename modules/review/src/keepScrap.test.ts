import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { ROBIN, SAM } from '@/comments.fakes'
import { localPlace } from '@/drivers/local'
import { createGate, type ReviewPlace } from '@/gate'
import { BEGUN, fakeVideo, writeReview, type FakeVideo } from '@/review.fakes'
import { describe } from '@/review'
import type { Account } from '@/view'

const ORIGIN = 'http://review.test'
let video: FakeVideo
let place: ReviewPlace
beforeEach(() => {
  video = fakeVideo()
  writeReview(video)
  video.record(...BEGUN)
  const scraps = ['one', 'two', 'asked'].map((id) => ({
    ...{ id, name: `About ${id}`, text: `Words of ${id}` },
  }))
  video.write('review/scrapbook.json', [
    { name: 'Ideas', at: '2027-01-02', says: 'All of them', scraps },
  ])
  const sketch = { scrap: 'asked' }
  const item = { id: 'a', name: 'A', scenes: [], says: 'It is new.', sketch }
  video.write('review/rounds.json', [
    { title: 'One', at: '2027-01-02', says: 'One change.', items: [item] },
  ])
  place = localPlace(video.folder, async () => undefined)
})
afterEach(() => rmSync(video.folder, { recursive: true }))

const ask = (who: Account, init?: RequestInit, at = place) =>
  createGate({ login: { whoIs: async () => who }, place: at })(
    new Request(`${ORIGIN}/${init ? 'scrapbook' : 'review.json'}`, init),
    ''
  )
const keep = (
  scrap: string,
  isKept: unknown = true,
  { who = ROBIN, origin = ORIGIN, at = place } = {}
) => {
  const body = JSON.stringify({ scrap, isKept })
  return ask(who, { method: 'POST', headers: { origin }, body }, at)
}
const seenBy = async (who: Account): Promise<string[]> => {
  const { scrapbook } = await (await ask(who)).json()
  return scrapbook.flatMap(({ scraps }: { scraps: { id: string }[] }) =>
    scraps.map(({ id }) => id)
  )
}
const written = () =>
  readFileSync(join(video.folder, 'review/scrapbook.json'), 'utf8')

it('shows everything to others but what the director keeps', async () => {
  const before: unknown = JSON.parse(written())
  expect(await seenBy(SAM)).toEqual(['one', 'two', 'asked'])
  const kept = await keep('one')
  expect(kept.status).toBe(200)
  expect((await kept.json()).scrapbook[0].scraps[0]).toMatchObject({
    ...{ id: 'one', isKept: true },
  })
  expect(await seenBy(SAM)).toEqual(['two', 'asked'])
  expect(await seenBy(ROBIN)).toEqual(['one', 'two', 'asked'])
  expect((await keep('one', false)).status).toBe(200)
  expect(await seenBy(SAM)).toEqual(['one', 'two', 'asked'])
  expect(JSON.parse(written())).toEqual(before)
})

it('lets only the director do that, from the page', async () => {
  const before = written()
  const status = async (...args: Parameters<typeof keep>) =>
    (await keep(...args)).status
  expect(await status('one', true, { who: SAM })).toBe(403)
  const looking = { ...ROBIN, mayWrite: false }
  expect(await status('one', true, { who: looking })).toBe(403)
  expect(await status('one', true, { origin: 'http://else.test' })).toBe(403)
  expect(await status('one', 'yes')).toBe(400)
  expect(await status('none')).toBe(409)
  expect(written()).toBe(before)
})

it('cannot be done where the scrapbook is only a copy', async () => {
  const { takes } = place
  if (!takes) throw new Error('Nobody can write here')
  const online = { ...place, takes: { ...takes, keepScrap: undefined } }
  expect((await keep('one', true, { at: online })).status).toBe(405)
  expect(await seenBy(SAM)).toEqual(['one', 'two', 'asked'])
})

it('cannot keep what a round shows', async () => {
  const refused = await keep('asked')
  expect(refused.status).toBe(409)
  expect(await refused.text()).toContain('round 1')
  expect(await seenBy(SAM)).toEqual(['one', 'two', 'asked'])
})

it('keeps two that are pressed at the same moment', async () => {
  await Promise.all([keep('one'), keep('two')])
  expect(await seenBy(SAM)).toEqual(['asked'])
})

it('lets no round show what the director keeps', async () => {
  const [group] = JSON.parse(written())
  const scraps = group.scraps.map((scrap: { id: string }) =>
    scrap.id === 'asked' ? { ...scrap, kept: true } : scrap
  )
  video.write('review/scrapbook.json', [{ ...group, scraps }])
  await expect(describe(video.folder)).rejects.toThrow(
    /rounds\.json.*"asked".*keeps to themselves/s
  )
})
