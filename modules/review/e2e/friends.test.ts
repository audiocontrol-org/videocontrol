/** The page for friends, in a browser. */
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { keptVideo, versionsIn } from '@videocontrol/project'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { colorOf, coloredVideo, START } from '@/e2e/colors'
import { openOnline } from '@/e2e/open'
import type { FakeVideo } from '@/review.fakes'
import { endLinks, shareFilm } from '@/share'
import { STILLS } from '@/stills'

let video: FakeVideo
let browser: Browser
let review: Awaited<ReturnType<typeof openOnline>>
let link: string
beforeAll(async () => {
  video = await coloredVideo()
  review = await openOnline(video.folder, {})
  const [{ name }] = await versionsIn(video.folder)
  const key = await shareFilm(review.site.store, {
    ...{ path: await keptVideo(video.folder, name), version: name },
    picture: join(video.folder, STILLS, name, `${START}.jpg`),
    title: 'Boats & "Waves"',
  })
  link = `${review.url}watch/${key}`
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  rmSync(video.folder, { recursive: true })
})

async function visit(width = 1360, height = 900) {
  const context = await browser.newContext({ viewport: { width, height } })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  const problems: string[] = []
  page.on('console', (one) => {
    if (one.type() === 'error') problems.push(one.text())
  })
  await page.goto(link)
  return { page, asked, problems }
}
const film = (page: Page) =>
  page.evaluate(() => {
    const [one] = document.getElementsByTagName('video')
    return { time: one.currentTime, isPaused: one.paused }
  })

it('has the title, the video and what is needed to play it', async () => {
  const { page, asked, problems } = await visit()
  await page.getByText('0:00 of 0:03').waitFor()
  expect(await page.title()).toBe('Boats & "Waves"')
  expect(await page.locator('body').innerText()).toMatch(
    /^Boats & "Waves"\s+Play the video\s+Play\s+0:00 of 0:03\s+Full screen$/
  )
  await page.getByRole('button', { name: 'Play the video' }).click()
  await page.waitForFunction(
    () => document.getElementsByTagName('video')[0].currentTime > 0.3
  )
  await page.getByRole('button', { name: 'Pause' }).click()
  expect((await film(page)).isPaused).toBe(true)
  // Nothing from elsewhere, and nothing of the review
  const { origin } = new URL(link)
  for (const url of asked)
    expect(url.startsWith(`${origin}/door/`) || url.startsWith(link)).toBe(true)
  expect(problems).toEqual([])
})

it('shows a picture until the video plays', async () => {
  const { page } = await visit()
  const poster = await page.locator('video').getAttribute('poster')
  const answer = await page.request.get(new URL(poster ?? '', link).href)
  const file = join(video.folder, 'poster.jpg')
  writeFileSync(file, await answer.body())
  expect(colorOf(file)).toBe('red')
})

it('goes to a place in the video, with the keyboard too', async () => {
  const { page } = await visit()
  const slider = page.getByRole('slider', { name: 'Place in the video' })
  await page.getByText('0:00 of 0:03').waitFor()
  await slider.fill('2')
  await page.getByText('0:02 of 0:03').waitFor()
  expect((await film(page)).time).toBeCloseTo(2, 1)
  await slider.press('ArrowLeft')
  await page.getByText('0:01 of 0:03').waitFor()
})

it('fits on a phone with all its controls, upright and lying', async () => {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ]) {
    const { page } = await visit(width, height)
    await page.getByText('0:00 of 0:03').waitFor()
    const wide = await page.evaluate(() => document.body.scrollWidth)
    expect(wide).toBeLessThanOrEqual(width)
    // Something that a finger can move
    const slider = await page.getByRole('slider').boundingBox()
    expect(slider?.width).toBeGreaterThan(100)
  }
})

it('fills the screen on an iPhone, which can only do it with the video', async () => {
  const context = await browser.newContext()
  await context.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    Object.defineProperty(HTMLVideoElement.prototype, 'webkitEnterFullscreen', {
      value(this: HTMLVideoElement) {
        document.title = `${this.tagName} fills the screen`
      },
    })
  })
  const page = await context.newPage()
  await page.goto(link)
  await page.getByRole('button', { name: 'Full screen' }).click()
  expect(await page.title()).toBe('VIDEO fills the screen')
})

it('says that the link has ended, and that something is wrong', async () => {
  const { page } = await visit()
  const heading = (name: string) =>
    page.getByRole('heading', { level: 1, name }).waitFor()
  review.site.store.answers = false
  await page.reload()
  await heading('The video cannot be shown right now')
  review.site.store.answers = true
  await endLinks(review.site.store)
  await page.reload()
  await heading('This link has ended')
  await page.getByText('can give you a new one').waitFor()
  expect(await page.title()).toBe('This link has ended')
})
