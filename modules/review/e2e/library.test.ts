/** All videos of a folder on this computer, in a browser. */
import { rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { chromium, type Browser } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { coloredVideo } from '@/e2e/colors'
import { openMenu } from '@/e2e/menu'
import { open } from '@/e2e/open'
import { BEGUN, fakeVideo, writeReview, type FakeVideo } from '@/review.fakes'

let video: FakeVideo
let browser: Browser
let review: Awaited<ReturnType<typeof open>>
beforeAll(async () => {
  video = await coloredVideo()
  review = await open(video.folder)
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  rmSync(dirname(video.folder), { recursive: true })
})

it('has the same menu, without a way to log out', async () => {
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(review.url)
  let menu = await openMenu(page)
  await menu.getByText('You are the director').waitFor()
  await menu.getByRole('link', { name: 'Three Colors' }).waitFor()
  expect(await menu.getByRole('button').count()).toBe(0)
  // One that is started meanwhile
  const other = fakeVideo(join(dirname(video.folder), 'ferry'))
  writeReview(other)
  other.record(...BEGUN)
  await page.reload()
  menu = await openMenu(page)
  await menu.getByRole('link', { name: 'Paper Boat' }).click()
  await page.getByRole('heading', { level: 1, name: 'Paper Boat' }).waitFor()
  expect(page.url()).toBe(`${review.top}ferry/`)
  await openMenu(page)
  await page.getByRole('link', { name: 'Your videos' }).click()
  await page.getByRole('heading', { level: 1, name: 'Your videos' }).waitFor()
  expect(page.url()).toBe(review.top)
  await page.getByRole('link', { name: 'Three Colors' }).click()
  await page.getByRole('heading', { level: 1, name: 'Three Colors' }).waitFor()
})

it('has the menu also on the page of a video that is broken', async () => {
  const other = fakeVideo(join(dirname(video.folder), 'broken'))
  other.write('review/review.json', '{')
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(`${review.top}broken/`)
  await page.getByRole('alert').getByText('review.json').waitFor()
  const menu = await openMenu(page)
  await menu.getByRole('link', { name: 'Three Colors' }).click()
  await page.getByRole('heading', { level: 1, name: 'Three Colors' }).waitFor()
})
