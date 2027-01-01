/** The stills of a storyboard, while there is no video. */
import { rmSync } from 'node:fs'
import type { Page as OpenReview } from '@videocontrol/command'
import { chromium, type Browser, type Locator, type Page } from 'playwright'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { readComments } from '@/commentsFile'
import { open } from '@/e2e/open'
import { BEGUN, fakeVideo, writeReview, type FakeVideo } from '@/review.fakes'

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="teal"/></svg>'

let video: FakeVideo
let review: OpenReview
let browser: Browser
let page: Page
const round = (title: string, items: object[]) => ({
  ...{ title, at: '2027-01-02', says: 'See.', items },
})
const still = (id: string, rest: object = {}) => ({
  ...{ id, name: `Still ${id}`, scenes: ['Intro'], says: 'A boat.' },
  ...{ sketch: { picture: 'art/boat.svg', alt: 'A boat' } },
  ...rest,
})
const WORDS = { id: 'words', name: 'Words', scenes: [], says: 'La la.' }
beforeAll(async () => {
  video = fakeVideo()
  writeReview(video)
  video.record(...BEGUN)
  video.write('art/boat.svg', SVG)
  video.write('review/rounds.json', [
    round('Stills', [still('a', { asks: 'Is it far enough?' }), still('b')]),
    // By now the round with the stills is in the archive
    round('Words', [WORDS]),
    round('More words', [WORDS]),
  ])
  review = await open(video.folder)
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  rmSync(video.folder, { recursive: true })
})
beforeEach(async () => {
  page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(review.url)
})

const top = () => page.locator('#video')
const board = () => page.locator('#storyboard')
const up = (part: Locator, name: string) =>
  part.getByRole('button', { name: `Thumbs up: ${name}` })

it('stand at the top and in the storyboard, each with its own thumbs', async () => {
  await page.getByRole('heading', { name: 'The scenes' }).waitFor()
  for (const part of [top(), board()]) {
    expect(await part.locator('img').count()).toBe(2)
    expect(await part.getByText('Is it far enough?').count()).toBe(1)
  }
  await up(top(), 'Still a').click()
  await board().locator('[aria-pressed="true"]').waitFor()
  expect(await up(board(), 'Still a').getAttribute('aria-pressed')).toBe('true')
  expect((await readComments(video.folder)).at(-1)).toMatchObject({
    about: { type: 'item', round: 1, item: 'a' },
    kind: 'like',
  })
})

it('have nothing to answer where nothing is drawn', async () => {
  await top()
    .getByRole('button', { name: /^Verse 1/ })
    .click()
  await top().getByText('nothing is drawn').waitFor()
  expect(
    await top()
      .getByRole('button', { name: /^Thumbs/ })
      .count()
  ).toBe(0)
  await top()
    .getByRole('button', { name: /^Intro/ })
    .click()
  await up(top(), 'Still b').waitFor()
  expect(await up(top(), 'Intro').count()).toBe(0)
  await top().getByText('There is a still').waitFor()
})

it('lose what was written everywhere once it is sent', async () => {
  const write = (part: Locator) =>
    part.getByRole('button', { name: 'Add a comment: Still b' })
  await write(top()).click()
  await top().getByRole('textbox').fill('Closer')
  await page.reload()
  await board().getByRole('textbox').waitFor()
  expect(await board().getByRole('textbox').inputValue()).toBe('Closer')
  await top().getByRole('button', { name: 'Send' }).click()
  await board().locator('.said').waitFor()
  expect(
    await page.getByRole('textbox').filter({ hasText: 'Closer' }).count()
  ).toBe(0)
  expect(
    (await readComments(video.folder)).filter(({ text }) => text === 'Closer')
  ).toHaveLength(1)
})
