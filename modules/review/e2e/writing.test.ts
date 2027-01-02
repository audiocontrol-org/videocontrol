/** What happens to words and thumbs while the way to the gate is slow. */
import { rmSync } from 'node:fs'
import type { Page as OpenReview } from '@videocontrol/command'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { SAM } from '@/comments.fakes'
import { readComments } from '@/commentsFile'
import { coloredVideo } from '@/e2e/colors'
import { open } from '@/e2e/open'
import type { FakeVideo } from '@/review.fakes'

let video: FakeVideo
let browser: Browser
let review: OpenReview
beforeAll(async () => {
  video = await coloredVideo()
  review = await open(video.folder, SAM)
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  rmSync(video.folder, { recursive: true })
})

async function look(): Promise<Page> {
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(review.url)
  await page.locator('#whole-video').waitFor()
  return page
}
const lineOf = (page: Page) => page.locator('#whole-video').getByRole('textbox')
const texts = async () =>
  (await readComments(video.folder)).map(({ text }) => text)

/** Holds back the first answer of the gate until it is let go. */
async function holdFirst(page: Page): Promise<() => void> {
  let letGo = (): void => undefined
  const held = new Promise<void>((resolve) => (letGo = resolve))
  await page.route(
    '**/comments',
    async (route) => {
      const response = await route.fetch()
      await held
      await route.fulfill({ response })
    },
    { times: 1 }
  )
  return letGo
}

it('takes no more words while a comment is on its way', async () => {
  const page = await look()
  const letGo = await holdFirst(page)
  await lineOf(page).fill('First')
  await lineOf(page).press('Enter')
  await page.locator('#whole-video textarea[readonly]').waitFor()
  letGo()
  await page.locator('#whole-video textarea:not([readonly])').waitFor()
  expect(await lineOf(page).inputValue()).toBe('')
  expect(await texts()).toContain('First')
  await page.close()
})

it('keeps new words if only the answer was lost', async () => {
  const page = await look()
  await page.route(
    '**/comments',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 }
  )
  await lineOf(page).fill('Lost')
  await lineOf(page).press('Enter')
  await page.getByText('Your words are still here').waitFor()
  await lineOf(page).fill('Lost and found')
  await page.getByRole('button', { name: 'Send again' }).click()
  await page.locator('.said', { hasText: 'Lost and found' }).waitFor()
  expect(await texts()).toContain('Lost and found')
  await page.close()
})

it('gives no time to words that were begun before the video', async () => {
  const page = await look()
  await lineOf(page).fill('All of it')
  await page.getByRole('button', { name: /^Go to 1:01/ }).click()
  const without = page.getByRole('button', { name: 'No time' })
  await without.click()
  await page.getByRole('button', { name: 'At 1:01', exact: true }).waitFor()
  await page.close()
})

it('shows every thumb, in whatever order the answers come', async () => {
  const page = await look()
  const letGo = await holdFirst(page)
  const up = (index: number) =>
    page
      .locator('#storyboard .shot')
      .nth(index)
      .getByRole('button', { name: /^Thumbs up/ })
  await up(0).click()
  await up(1).click()
  // Long enough for the second answer to come first
  await page.waitForTimeout(300)
  letGo()
  for (const index of [0, 1])
    await page
      .locator('#storyboard .shot')
      .nth(index)
      .getByText('You', { exact: true })
      .waitFor()
  await page.close()
})

it('keeps the focus on a thumb that was pressed', async () => {
  const page = await look()
  const up = page
    .locator('#whole-video')
    .getByRole('button', { name: /^Thumbs up/ })
  await up.press('Enter')
  await page.locator('#whole-video .thumbs').getByText('You').waitFor()
  expect(await up.evaluate((one) => one === document.activeElement)).toBe(true)
  await page.close()
})

it('lets go of a scene once the comment about it was sent', async () => {
  const page = await look()
  const now = page.locator('#scene-now')
  const letGo = await holdFirst(page)
  await now.getByRole('button', { name: /^Add a comment/ }).click()
  await now.getByRole('textbox').fill('Slower')
  await now.getByRole('textbox').press('Enter')
  await now.getByRole('textbox').blur()
  letGo()
  await now.locator('.said', { hasText: 'Slower' }).waitFor()
  // The scene before is there by its time
  await page.locator('video').evaluate((player: HTMLVideoElement) => {
    Object.defineProperty(player, 'currentTime', { value: -30 })
    player.dispatchEvent(new Event('timeupdate'))
  })
  await now.getByRole('heading', { name: 'Intro' }).waitFor()
  await page.close()
})
