/** What stands below a picture once many people have answered. */
import { rmSync } from 'node:fs'
import type { Page as OpenReview } from '@videocontrol/command'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { comment, OARS, person, SAM } from '@/comments.fakes'
import { COLORS, coloredVideo } from '@/e2e/colors'
import { open } from '@/e2e/open'
import type { FakeVideo } from '@/review.fakes'

const MANY = [
  ...['Bartholomew Featherstonehaugh', 'Maximiliana Oberhuemer'],
  ...['Konstantinos Papadopoulos', 'Wilhelmina Vandersteen'],
].map((name) => person(name))

let video: FakeVideo
let browser: Browser
let review: OpenReview
beforeAll(async () => {
  video = await coloredVideo()
  const item = (id: string, rest: object) => ({
    ...{ id, name: `The ${id}`, scenes: ['Verse 1'], says: 'It is new.' },
    ...rest,
  })
  const round = (title: string, items: object[]) => ({
    ...{ title, at: '2027-01-02', says: 'Look at it.', items },
  })
  video.write('review/rounds.json', [
    round('Oars', [item('oars', { shot: COLORS[1] }), item('plain', {})]),
    round('Wind', [item('wind', { shot: COLORS[0], answers: [5] })]),
  ])
  const [first, second] = MANY
  video.write('review/comments.json', [
    ...[...MANY, SAM].map((who, index) =>
      comment(index + 1, who, OARS, index === 4 ? { text: 'More wind' } : {})
    ),
    ...['One', 'Two', 'Three'].map((text, index) =>
      comment(index + 6, second, OARS, { kind: 'text', text })
    ),
    comment(9, first, OARS, { kind: 'dislike' }),
  ])
  review = await open(video.folder, SAM)
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  rmSync(video.folder, { recursive: true })
})

async function look(width: number): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  page.setDefaultTimeout(5000)
  await page.goto(review.url)
  await page.waitForSelector('#round-1')
  await page
    .locator('#round-1 summary')
    .click({ timeout: 500 })
    .catch(() => undefined)
  return page
}
const oars = (page: Page) => page.locator('#round-1-oars')

it('has room for many long names on a phone, and shows all', async () => {
  const page = await look(390)
  const names = oars(page).locator('.thumbs button.names')
  expect(await names.innerText()).toBe('You, Maximiliana Oberhuemer and others')
  await names.click()
  const all = oars(page).locator('.names-all')
  expect(await all.innerText()).toBe(
    'You, Maximiliana Oberhuemer, Konstantinos Papadopoulos and Wilhelmina Vandersteen'
  )
  // Whoever has changed their mind stands at the other thumb only
  expect(await all.innerText()).not.toContain('Bartholomew')
  const [thumb, list] = await Promise.all([
    oars(page).locator('.thumb').first().boundingBox(),
    all.boundingBox(),
  ])
  expect(list?.y).toBeGreaterThanOrEqual((thumb?.y ?? 0) + 44)
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(await overflow()).toBe(0)
  await page.close()
})

it('shows the two newest comments until all are wanted', async () => {
  const page = await look(1360)
  const said = oars(page).locator('.said')
  expect(await said.count()).toBe(2)
  expect(await said.first().innerText()).toContain('Three')
  await oars(page).getByText('View all 4 comments').click()
  expect(await said.count()).toBe(4)
  // What became of the first one
  const answer = oars(page).locator('.answer')
  expect(await answer.innerText()).toContain('The agent It is new.')
  await answer.getByRole('link', { name: 'The wind, in round 2' }).click()
  await page.waitForURL(/#round-2-wind$/)
  await oars(page).getByText('Show fewer comments').click()
  expect(await said.count()).toBe(2)
  await page.close()
})

it('puts all of it below the picture, and the text beside it', async () => {
  const placesAt = async (width: number) => {
    const page = await look(width)
    const boxOf = async (part: string) => {
      const box = await oars(page).locator(part).first().boundingBox()
      if (!box) throw new Error(`There is no ${part}`)
      return box
    }
    const [picture, thumbs, text, line, said] = await Promise.all(
      ['img', '.thumbs', 'h3', 'textarea', '.said'].map(boxOf)
    )
    expect(
      await page.locator('#round-1-plain').getByRole('button').count()
    ).toBe(2)
    await page.close()
    return { picture, thumbs, text, line, said }
  }
  const phone = await placesAt(390)
  const order = [phone.picture, phone.thumbs, phone.text, phone.line]
  for (const [index, { y }] of [...order.slice(1), phone.said].entries())
    expect(y).toBeGreaterThan(order[index].y + order[index].height - 1)
  const wide = await placesAt(1360)
  expect(wide.text.x).toBeGreaterThan(wide.picture.x + wide.picture.width)
  expect(wide.thumbs.x).toBe(wide.picture.x)
  expect(wide.line.y).toBeGreaterThan(wide.thumbs.y)
  expect(wide.said.x).toBe(wide.picture.x)
})
