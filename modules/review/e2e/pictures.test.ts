import { rmSync } from 'node:fs'
import type { Page as OpenReview } from '@videocontrol/command'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { coloredVideo } from '@/e2e/colors'
import { open } from '@/e2e/open'
import type { FakeVideo } from '@/review.fakes'

const PHONE = { width: 390, height: 780 }

let video: FakeVideo
let review: OpenReview
let browser: Browser
beforeAll(async () => {
  video = await coloredVideo()
  video.write('review/ring.svg', RINGED)
  video.write('review/foundations.json', {
    documents: [],
    assets: [],
    designs: [
      {
        about: 'The look',
        why: 'It is wide',
        options: [
          {
            ...{ name: 'Wide', alt: 'A wide picture', fate: 'chosen' },
            picture: 'review/ring.svg',
          },
        ],
      },
    ],
  })
  review = await open(video.folder)
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  rmSync(video.folder, { recursive: true })
})

const RINGED =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="teal"/></svg>'

describe('a picture on a phone', () => {
  async function look(path = ''): Promise<Page> {
    const page = await browser.newPage({ viewport: PHONE, hasTouch: true })
    page.setDefaultTimeout(5000)
    await page.goto(review.url + path)
    return page
  }
  const openerIn = (page: Page) =>
    page.getByRole('button', { name: /^See it full screen/ }).first()
  const alone = (page: Page) => page.getByRole('dialog')
  const sizeOf = async (page: Page) => {
    const box = await alone(page).locator('img').boundingBox()
    if (!box) throw new Error('No picture is shown')
    return box
  }

  it('fills the screen alone, and closes to where it was', async () => {
    const page = await look()
    const opener = openerIn(page)
    await opener.scrollIntoViewIfNeeded()
    const before = await page.evaluate(() => scrollY)
    await opener.tap()
    expect(await alone(page).boundingBox()).toEqual({ x: 0, y: 0, ...PHONE })
    const { x, width } = await sizeOf(page)
    expect([x, width]).toEqual([0, PHONE.width])
    await alone(page).getByRole('button', { name: 'Close' }).tap()
    await alone(page).waitFor({ state: 'detached' })
    expect(await page.evaluate(() => scrollY)).toBe(before)
    expect(
      await opener.evaluate((button) => button === document.activeElement)
    ).toBe(true)
    await page.close()
  })

  it('gets larger with a tap, and small enough to see all with another', async () => {
    const page = await look('foundations')
    // The ring around what was chosen lies over it
    await openerIn(page).tap()
    await alone(page).getByRole('button', { name: 'Make it larger' }).tap()
    const larger = await sizeOf(page)
    expect(larger.height).toBeCloseTo(PHONE.height, 0)
    expect(larger.width).toBeCloseTo((PHONE.height * 16) / 9, 0)
    // Its middle is in the middle, and all of it can be reached
    expect(larger.x + larger.width / 2).toBeCloseTo(PHONE.width / 2, -1)
    await alone(page).getByRole('button', { name: 'Show all of it' }).tap()
    expect((await sizeOf(page)).width).toBe(PHONE.width)
    await page.keyboard.press('Escape')
    await alone(page).waitFor({ state: 'detached' })
    await page.close()
  })
})
