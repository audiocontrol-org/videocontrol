/** Files that the pages load from another address than the gate. */
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { keptVideo, versionsIn } from '@videocontrol/project'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { coloredVideo, START } from '@/e2e/colors'
import { openFiles, openOnline } from '@/e2e/open'
import { invite } from '@/people'
import type { FakeVideo } from '@/review.fakes'
import { shareFilm } from '@/share'
import { STILLS } from '@/stills'

let video: FakeVideo
let browser: Browser
let elsewhere: Awaited<ReturnType<typeof openFiles>>
let review: Awaited<ReturnType<typeof openOnline>>
beforeAll(async () => {
  video = await coloredVideo()
  elsewhere = await openFiles()
  const people = { Google: 'sam@example.com' }
  review = await openOnline(video.folder, people, false, elsewhere.files)
  await invite(review.site.video, {
    ...{ email: people.Google, name: 'Sam', isDirector: false },
  })
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  await elsewhere.close()
  rmSync(video.folder, { recursive: true })
})

async function visit(url: string) {
  const page = await (await browser.newContext()).newPage()
  page.setDefaultTimeout(5000)
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  const problems: string[] = []
  page.on('console', (one) => {
    if (one.type() === 'error') problems.push(one.text())
  })
  await page.goto(url)
  return { page, asked, problems }
}

/** Plays from the middle, so that a part of the file is asked for. */
async function playsFromTheMiddle(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (document.querySelector('video')?.readyState ?? 0) >= 2
  )
  await page.evaluate(async () => {
    const [film] = document.getElementsByTagName('video')
    film.currentTime = 1.5
    await film.play()
  })
  await page.waitForFunction(
    () => document.getElementsByTagName('video')[0].currentTime > 1.7
  )
}
/** Of the gate, apart from the pages themselves. */
const filesOfTheGate = (asked: readonly string[]) =>
  asked.filter(
    (url) => url.startsWith(review.top) && /\/file\/|\.mp4|\.jpg/.test(url)
  )

it('plays the video and shows the pictures of a review', async () => {
  const { page, asked, problems } = await visit(review.url)
  // The door says that one has to log in, which the browser calls a problem
  await page.getByRole('link', { name: 'Google' }).click()
  await page.getByRole('button', { name: 'Menu' }).waitFor()
  problems.length = 0
  await playsFromTheMiddle(page)
  const widths = await page
    .getByRole('group', { name: 'Shots' })
    .locator('img')
    .evaluateAll((all) =>
      all.map((one) => (one instanceof HTMLImageElement ? one.naturalWidth : 0))
    )
  expect(widths).toEqual([320, 320, 320])
  expect(filesOfTheGate(asked)).toEqual([])
  expect(elsewhere.asked.join()).toMatch(/\.mp4/)
  expect(problems).toEqual([])
})

it('plays the video for friends', async () => {
  const [{ name }] = await versionsIn(video.folder)
  const key = await shareFilm(
    review.site.video,
    {
      ...{ path: await keptVideo(video.folder, name), version: name },
      picture: join(video.folder, STILLS, name, `${START}.jpg`),
      title: 'Boats',
    },
    elsewhere.files
  )
  const { page, asked, problems } = await visit(`${review.url}watch/${key}`)
  await playsFromTheMiddle(page)
  expect(filesOfTheGate(asked)).toEqual([])
  expect(problems).toEqual([])
})
