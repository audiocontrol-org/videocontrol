/** How people log in, in a browser. The people and the service are made up. */
import { rmSync } from 'node:fs'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { coloredVideo } from '@/e2e/colors'
import { openOnline } from '@/e2e/open'
import { proofOf, proven } from '@/login.fakes'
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
  await invite(review.site.video, {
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

it('logs nobody in with a link that somebody else has sent', async () => {
  const proof = encodeURIComponent(proofOf(proven('sam@example.com')))
  const page = await visit(`#proof=${proof}`)
  await heading(page, 'The login did not work').waitFor()
  expect(page.url()).not.toContain('proof')
  // Each login that was begun counts once
  await page.getByRole('link', { name: 'Google' }).click()
  await page.getByText('You are logged in as Sam').waitFor()
  await page.context().clearCookies()
  await page.goto(`${review.url}?again#proof=${proof}`)
  await heading(page, 'The login did not work').waitFor()
})

it('leaves nothing of a login in the address, also in a second window', async () => {
  const page = await visit('foundations')
  const second = await page.context().newPage()
  await second.goto(`${review.url}archive`)
  for (const window of [page, second]) {
    await window.getByRole('link', { name: 'Google' }).click()
    await window.getByText('You are logged in as Sam').waitFor()
    expect(window.url()).not.toContain('proof')
  }
  expect(second.url()).toBe(`${review.url}archive`)
})

it('plays a video of several pieces to its end, and from the middle', async () => {
  const page = await visit()
  await page.getByRole('link', { name: 'Google' }).click()
  await page.locator('video').waitFor()
  const played = await page.evaluate(async () => {
    const [film] = document.getElementsByTagName('video')
    film.muted = true
    const ends = () =>
      new Promise((resolve) => (film.onended = () => resolve(true)))
    const first = ends()
    await film.play()
    await first
    const second = ends()
    film.currentTime = 1.5
    await film.play()
    await second
    return film.error === null
  })
  expect(played).toBe(true)
})

it('says when somebody could not be logged out', async () => {
  const page = await visit('', 390)
  await page.getByRole('link', { name: 'Google' }).click()
  await page.getByRole('button', { name: 'Contents' }).click()
  review.site.store.answers = false
  await page.getByRole('button', { name: 'Log out' }).click()
  await page.getByRole('alert').waitFor()
  review.site.store.answers = true
  expect(await page.getByRole('alert').isVisible()).toBe(true)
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
  const refused = await visit('foundations')
  await heading(refused, 'Log in to the review').waitFor()
  await refused.goto(`${review.url}?again#error=access_denied`)
  await heading(refused, 'The login did not work').waitFor()
  // Loading it again does not lose where one wanted to go
  await refused.reload()
  await refused.getByRole('link', { name: 'Google' }).click()
  await refused.getByText('You are logged in as Sam').waitFor()
  expect(refused.url()).toBe(`${review.url}foundations`)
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
