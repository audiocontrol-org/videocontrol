/** Several videos at one place, in a browser. */
import { mkdirSync, rmSync } from 'node:fs'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { coloredVideo } from '@/e2e/colors'
import { isIn, menuOf, openMenu } from '@/e2e/menu'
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
  // The menu slides in
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((one) => one.finished))
  )
  await page.screenshot({ path: `${PICTURES}/${name}.png` })
}

it('lists them after the login, and leads to one and back', async () => {
  const page = await enter('Google')
  await heading(page, 'Your videos').waitFor()
  await isIn(page)
  const listed = await page.getByRole('listitem').allInnerTexts()
  expect(listed.map((text) => text.split('\n')[0])).toEqual([
    ...['Night Ferry', 'Paper Boat'],
  ])
  await picture(page, 'list')
  await page.getByRole('link', { name: 'Night Ferry' }).click()
  await heading(page, 'Night Ferry').waitFor()
  expect(page.url()).toBe(`${review.top}ferry/`)
  await openMenu(page)
  await page.getByRole('link', { name: 'Your videos' }).click()
  await heading(page, 'Your videos').waitFor()
  await openMenu(page)
  await page.getByRole('button', { name: 'Log out' }).click()
  await heading(page, 'Log in to the review').waitFor()
  expect(page.url()).toBe(review.top)
})

it('has the menu with only one, but no way to a list', async () => {
  const page = await enter('GitHub')
  await heading(page, 'Night Ferry').waitFor()
  await isIn(page, 'Robin')
  const menu = await openMenu(page)
  await menu.getByRole('link', { name: 'Night Ferry' }).waitFor()
  await menu.getByText('Your videos').waitFor()
  expect(await menu.getByRole('link').count()).toBe(1)
})

it('switches from one to another in the menu', async () => {
  const page = await enter('Google', `${review.top}ferry/`)
  const menu = await openMenu(page)
  await menu.getByRole('link', { name: 'Paper Boat' }).waitFor()
  const current = menu.locator('[aria-current=page]')
  expect(await current.innerText()).toMatch(/^Night Ferry\s+You are here$/)
  await picture(page, 'menu')
  await menu.getByRole('link', { name: 'Paper Boat' }).click()
  await page.waitForURL(review.url)
  await openMenu(page)
  expect(await current.innerText()).toContain('Paper Boat')
})

it('closes the menu, and lets nobody reach the page before', async () => {
  const page = await enter('Google', review.url)
  const button = page.getByRole('button', { name: 'Menu' })
  const main = page.locator('main')
  const isBehind = () => main.evaluate((part) => part.matches('[inert]'))
  const closings = [
    () => button.click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(1000, 500),
  ]
  for (const close of closings) {
    await openMenu(page)
    expect(await isBehind()).toBe(true)
    await close()
    await menuOf(page).waitFor({ state: 'detached' })
    expect(await isBehind()).toBe(false)
  }
  await openMenu(page)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(
    'Menu'
  )
})

it('stays in the video with every link and file', async () => {
  const page = await enter('Google', `${review.top}ferry/foundations`)
  await heading(page, 'Foundations').waitFor()
  expect(page.url()).toBe(`${review.top}ferry/foundations`)
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  for (const path of ['', 'foundations', 'archive']) {
    await page.goto(`${review.top}ferry/${path}`)
    await isIn(page)
    const links = await page.evaluate(() =>
      [...document.links].map(({ href }) => href)
    )
    expect(links.length).toBeGreaterThan(5)
    // The menu is closed, and all that is left is the video's own
    const outside = links.filter(
      (one) => !one.startsWith(`${review.top}ferry/`)
    )
    expect(outside).toEqual([])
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
  await isIn(page)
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
  await isIn(second)
  expect(second.url()).toBe(`${review.top}ferry/archive`)
})

it('fits on a phone', async () => {
  const page = await enter('Google', review.top, 390)
  await heading(page, 'Your videos').waitFor()
  await picture(page, 'list-phone')
  const width = () => page.evaluate(() => document.documentElement.scrollWidth)
  expect(await width()).toBe(390)
  await page.goto(review.url)
  await heading(page, 'Three Colors').waitFor()
  await picture(page, 'video-phone')
  const menu = await openMenu(page)
  await menu.getByRole('link', { name: 'Paper Boat' }).waitFor()
  await picture(page, 'menu-phone')
  // Only one of the two is open
  await page.getByRole('button', { name: 'Contents' }).click()
  await menu.waitFor({ state: 'detached' })
  await picture(page, 'contents-phone')
  await page.getByRole('link', { name: 'Storyboard' }).click()
  await page.waitForURL(/#storyboard$/)
  expect(await width()).toBe(390)
  // The bar stays, and covers nothing of what was asked for
  const topOf = (part: string) =>
    page.locator(part).evaluate((one) => one.getBoundingClientRect().top)
  expect(await topOf('.bar')).toBe(0)
  expect(await topOf('#storyboard')).toBeGreaterThanOrEqual(56)
  expect(await topOf('#storyboard')).toBeLessThan(200)
  await page.goto(`${review.top}nowhere/`)
  await heading(page, 'You cannot open this page').waitFor()
  await picture(page, 'closed-phone')
})
