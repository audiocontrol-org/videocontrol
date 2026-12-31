/** Several videos at one place, in a browser. */
import { mkdirSync, rmSync } from 'node:fs'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { coloredVideo } from '@/e2e/colors'
import { openOnline } from '@/e2e/open'
import { showIn } from '@/online.fakes'
import { invite } from '@/people'
import { putReview } from '@/put'
import type { FakeVideo } from '@/review.fakes'
import { sectionOf } from '@/section'
import { makeReview } from '@/drivers/local'

const PICTURES = process.env.REVIEW_PICTURES
const [SAM, ROBIN] = ['sam@example.com', 'robin@example.com']
let video: FakeVideo
let browser: Browser
let review: Awaited<ReturnType<typeof openOnline>>
beforeAll(async () => {
  video = await coloredVideo()
  review = await openOnline(video.folder, { Google: SAM, GitHub: ROBIN }, true)
  const { site } = review
  const ferry = sectionOf(site.store, 'ferry')
  const made = await makeReview(video.folder)
  const edition = await putReview(ferry, {
    ...{ ...made, review: { ...made.review, title: 'Night Ferry' } },
  })
  const now = { edition, before: null, takesComments: true }
  await showIn(site.store, 'ferry', now, 0, 'Night Ferry')
  for (const section of [site.video, ferry])
    await invite(section, { email: SAM, name: 'Sam', isDirector: false })
  await invite(ferry, { email: ROBIN, name: 'Robin', isDirector: false })
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  rmSync(video.folder, { recursive: true })
})

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name })
async function enter(way: string, address = review.top, width = 1360) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(address)
  await page.getByRole('link', { name: way }).click()
  return page
}
/** For whoever wants to look at the pages. */
async function picture(page: Page, name: string): Promise<void> {
  if (PICTURES === undefined) return
  mkdirSync(PICTURES, { recursive: true })
  await page.screenshot({ path: `${PICTURES}/${name}.png` })
}

it('lists them after the login, and leads to one and back', async () => {
  const page = await enter('Google')
  await heading(page, 'Your videos').waitFor()
  await page.getByText(`You are logged in as ${SAM}`).waitFor()
  expect(await page.getByRole('listitem').allInnerTexts()).toEqual([
    ...['Night Ferry', 'Paper Boat'],
  ])
  await picture(page, 'list')
  await page.getByRole('link', { name: 'Night Ferry' }).click()
  await heading(page, 'Night Ferry').waitFor()
  expect(page.url()).toBe(`${review.top}ferry/`)
  await page.getByRole('link', { name: 'Your videos' }).click()
  await heading(page, 'Your videos').waitFor()
  await page.getByRole('button', { name: 'Log out' }).click()
  await heading(page, 'Log in to the review').waitFor()
  expect(page.url()).toBe(review.top)
})

it('shows no way to a list that has only one', async () => {
  const listed: string[] = []
  const page = await enter('GitHub')
  page.on('response', (one) => void listed.push(new URL(one.url()).pathname))
  await heading(page, 'Night Ferry').waitFor()
  await page.reload()
  await page.getByText('You are logged in as Robin').waitFor()
  await page.waitForLoadState('networkidle')
  expect(listed).toContain('/videos.json')
  expect(await page.getByRole('link', { name: 'Your videos' }).count()).toBe(0)
})

it('stays in the video with every link and file', async () => {
  const page = await enter('Google', `${review.top}ferry/foundations`)
  await heading(page, 'Foundations').waitFor()
  expect(page.url()).toBe(`${review.top}ferry/foundations`)
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  for (const path of ['', 'foundations', 'archive']) {
    await page.goto(`${review.top}ferry/${path}`)
    await page.getByText('You are logged in as Sam').waitFor()
    const links = await page.evaluate(() =>
      [...document.links].map(({ href }) => href)
    )
    expect(links.length).toBeGreaterThan(5)
    const outside = links.filter(
      (one) => !one.startsWith(`${review.top}ferry/`)
    )
    expect(new Set(outside)).toEqual(new Set([review.top]))
  }
  const above = asked.filter((one) => !one.startsWith(`${review.top}ferry/`))
  expect(new Set(above)).toEqual(new Set([`${review.top}videos.json`]))
})

it('says as whom somebody cannot open one', async () => {
  const page = await enter('GitHub', review.url)
  await heading(page, 'You cannot open this page').waitFor()
  await page.getByText(ROBIN).waitFor()
  expect(await page.content()).not.toContain('Paper Boat')
  await picture(page, 'closed')
  // The same where nothing is
  await page.goto(`${review.top}nowhere/`)
  await heading(page, 'You cannot open this page').waitFor()
  await page.getByRole('link', { name: 'Your videos' }).click()
  await heading(page, 'Night Ferry').waitFor()
  await page.goto(review.url)
  await page.getByRole('button', { name: 'Use another account' }).click()
  await page.getByRole('link', { name: 'Google' }).click()
  await heading(page, 'Three Colors').waitFor()
  expect(page.url()).toBe(review.url)
})

it('keeps what was typed for one video out of the other', async () => {
  const page = await enter('Google', review.url)
  const video = page.locator('#video')
  const write = video.getByRole('button', { name: /^(Respond|Write)/ }).first()
  await write.click()
  await video.getByRole('textbox').fill('Only for the first one')
  await page.reload()
  await page.getByText('You are logged in as Sam').waitFor()
  await video
    .getByRole('button', { name: /^(Respond|Write)/ })
    .first()
    .click()
  const kept = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('textarea')].map(({ value }) => value)
    )
  expect(await kept()).toContain('Only for the first one')
  // Also if both have the same title
  await page.route('**/ferry/review.json', async (route) => {
    const answer = await route.fetch()
    const body = (await answer.text()).replaceAll('Night Ferry', 'Three Colors')
    await route.fulfill({ response: answer, body })
  })
  await page.goto(`${review.top}ferry/`)
  await heading(page, 'Three Colors').waitFor()
  await write.click()
  expect(await kept()).not.toContain('Only for the first one')
})

it('arrives where a second window wanted to go', async () => {
  const page = await enter('GitHub', `${review.top}ferry/foundations`)
  await heading(page, 'Foundations').waitFor()
  await page.context().clearCookies()
  const second = await page.context().newPage()
  second.setDefaultTimeout(5000)
  for (const [window, path] of [
    [page, 'ferry/foundations'],
    [second, 'ferry/archive'],
  ] as const)
    await window.goto(`${review.top}${path}?anew`)
  for (const window of [page, second])
    await window.getByRole('link', { name: 'Google' }).click()
  // The first page there is the list by now, which was not asked for
  await heading(second, 'Archive').waitFor()
  await second.getByText('You are logged in as Sam').waitFor()
  expect(second.url()).toBe(`${review.top}ferry/archive`)
})

it('fits on a phone', async () => {
  const page = await enter('Google', review.top, 390)
  await heading(page, 'Your videos').waitFor()
  await picture(page, 'list-phone')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390
  )
  await page.goto(`${review.top}nowhere/`)
  await heading(page, 'You cannot open this page').waitFor()
  await picture(page, 'closed-phone')
})
