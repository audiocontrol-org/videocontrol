/** How people log in, in a browser. The people and the service are made up. */
import { rmSync } from 'node:fs'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { coloredVideo } from '@/e2e/colors'
import { openOnline } from '@/e2e/open'
import { invite } from '@/people'
import type { FakeVideo } from '@/review.fakes'

let video: FakeVideo
let browser: Browser
let review: Awaited<ReturnType<typeof openOnline>>
beforeAll(async () => {
  video = await coloredVideo()
  review = await openOnline(video.folder, {
    ...{ Google: 'sam@example.com', GitHub: 'sam.other@example.com' },
  })
  await invite(review.site.store, {
    ...{ email: 'sam@example.com', name: 'Sam', isDirector: false },
  })
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  rmSync(video.folder, { recursive: true })
})

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name })
async function visit(path = '', width = 1360): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  const page = await context.newPage()
  await page.goto(`${review.url}${path}`)
  return page
}

it('lets an invited person in, to where they wanted to go', async () => {
  const page = await visit('foundations#documents')
  await heading(page, 'Log in to the review').waitFor()
  expect(await page.title()).toBe('Log in')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.getByText('You are logged in as Sam').waitFor()
  expect(page.url()).toBe(`${review.url}foundations#documents`)
  expect(await page.title()).toBe('Three Colors')
  // Scripts cannot read the session, and nothing is left of the proof
  expect(await page.evaluate(() => document.cookie)).toBe('')
  expect(
    await page.evaluate(() => JSON.stringify({ ...sessionStorage }))
  ).not.toContain('sam@')
})

it('plays the video and shows the stills to somebody who is in', async () => {
  const page = await visit()
  await page.getByRole('link', { name: 'Google' }).click()
  const player = page.locator('video')
  await player.waitFor()
  await page.waitForFunction(() => {
    const [film] = document.getElementsByTagName('video')
    return film.readyState > 0 && film.duration > 2.9
  })
  expect(await player.getAttribute('src')).toContain(review.edition)
  const still = page.locator('img[src*="still-1.jpg"]').first()
  await still.scrollIntoViewIfNeeded()
  await page.waitForFunction(() =>
    [...document.images].some(
      ({ src, naturalWidth }) => src.includes('still-1.jpg') && naturalWidth > 0
    )
  )
  // Nobody can write yet
  expect(await page.getByRole('textbox').count()).toBe(0)
})

it('tells somebody who is not invited, and lets them try another account', async () => {
  const page = await visit()
  await page.getByRole('link', { name: 'GitHub' }).click()
  await heading(page, 'This account is not invited').waitFor()
  await page.getByText('sam.other@example.com').waitFor()
  await page.getByRole('button', { name: 'Use another account' }).click()
  await page.getByRole('link', { name: 'Google' }).click()
  await page.getByText('You are logged in as Sam').waitFor()
})

it('says when the login does not work', async () => {
  const page = await visit()
  await heading(page, 'Log in to the review').waitFor()
  review.site.service.answers = false
  await page.getByRole('link', { name: 'Google' }).click()
  await heading(page, 'Login does not work right now').waitFor()
  review.site.service.answers = true
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('link', { name: 'Google' }).click()
  await page.getByText('You are logged in as Sam').waitFor()
  const refused = await visit('#error=access_denied')
  await heading(refused, 'The login did not work').waitFor()
})

it('lets somebody log out, on a phone too', async () => {
  const page = await visit('', 390)
  await page.getByRole('link', { name: 'Google' }).click()
  await page.getByRole('button', { name: 'Contents' }).click()
  await page.getByRole('button', { name: 'Log out' }).click()
  await heading(page, 'Log in to the review').waitFor()
  await page.reload()
  await heading(page, 'Log in to the review').waitFor()
})
