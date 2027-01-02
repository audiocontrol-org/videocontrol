import { spawn } from 'node:child_process'
import { rmSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Page as OpenReview } from '@videocontrol/command'
import { chromium, type Browser, type Page } from 'playwright'
import {
  afterAll,
  beforeAll,
  describe as group,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest'
import { COLORS, colorOf, coloredVideo, START } from '@/e2e/colors'
import { open } from '@/e2e/open'
import { describe } from '@/review'
import { fakeVideo, scene, shot, type FakeVideo } from '@/review.fakes'
import { takeStills } from '@/stills'

const from = (path: string) => fileURLToPath(new URL(path, import.meta.url))

let video: FakeVideo
let review: OpenReview
let browser: Browser
beforeAll(async () => {
  video = await coloredVideo()
  review = await open(video.folder)
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  rmSync(video.folder, { recursive: true })
})

group('stills', () => {
  it('show the very picture of each time, and are taken once', async () => {
    const { shown, files } = await describe(video.folder)
    if (!shown) throw new Error('No video is shown')
    const take = () =>
      takeStills(video.folder, shown.version, shown.video, shown.times)
    rmSync(`${video.folder}/review/stills`, { recursive: true, force: true })
    expect(await take()).toBe(3)
    const stills = COLORS.map(
      (_, index) => files.get(`still-${index + 1}.jpg`) ?? ''
    )
    expect(stills.map(colorOf)).toEqual(COLORS)
    const written = statSync(stills[0]).mtimeMs
    expect(await take()).toBe(0)
    expect(statSync(stills[0]).mtimeMs).toBe(written)
  })
})

group('the server', () => {
  it('answers with parts of the video', async () => {
    const response = await fetch(`${review.url}file/video.mp4`, {
      headers: { range: 'bytes=4-7' },
    })
    expect(response.status).toBe(206)
    expect(await response.text()).toBe('ftyp')
  })

  it('gives another website nothing', async () => {
    const response = await fetch(`${review.url}review.json`, {
      headers: { origin: 'http://elsewhere.test' },
    })
    expect(response.status).toBe(403)
    expect(await response.text()).not.toContain('Three Colors')
  })
})

group('the page', () => {
  /** What the pages have asked other places for. */
  const elsewhere: string[] = []
  async function look(address = review.url): Promise<Page> {
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    page.on('request', (request) => {
      if (!request.url().startsWith(new URL('/', address).href))
        elsewhere.push(request.url())
    })
    await page.goto(address)
    return page
  }
  /** Where the player is, in seconds of its file. */
  const place = (page: Page) =>
    page.locator('video').evaluate((player: HTMLVideoElement) => ({
      time: player.currentTime,
      paused: player.paused,
    }))
  const button = (page: Page, name: string | RegExp) =>
    page.getByRole('button', { name })

  it('shows the first picture of the storyboard until the video plays', async () => {
    const page = await look()
    const poster = await page.locator('video').getAttribute('poster')
    const shot = await page.locator('.strip img').first().getAttribute('src')
    expect(poster).toBe(shot)
    expect(poster).toContain('still-1.jpg')
    await page.close()
  })

  it('leads from shots and scenes to their time in the video', async () => {
    const page = await look()
    await button(page, /^Go to 1:01/).click()
    await vi.waitFor(async () =>
      expect((await place(page)).time).toBeCloseTo(1.01, 2)
    )
    // It is not in the video, and can be read about all the same
    await button(page, /^Intro, 0:00/).click()
    expect(await page.locator('#scene-now h3').innerText()).toBe('Intro')
    expect((await place(page)).time).toBeCloseTo(1.01, 2)
    await button(page, /^Verse 1, 1:00/).click()
    await vi.waitFor(async () =>
      expect((await place(page)).time).toBeCloseTo(0.01, 2)
    )
    await page.close()
  })

  it('leads from the storyboard to the video and back', async () => {
    const page = await look()
    await button(page, 'Watch in video from 1:02').click()
    await vi.waitFor(async () =>
      expect((await place(page)).time).toBeGreaterThan(2)
    )
    await vi.waitFor(async () =>
      expect(await page.locator('.now').innerText()).toContain('blue is seen')
    )
    await button(page, 'Show in storyboard').click()
    expect((await place(page)).paused).toBe(true)
    const focused = await page.evaluate(() => document.activeElement?.id)
    expect(focused).toBe('shot-3')
    await page.close()
  })

  it('begins with the video if a scene and a shot have begun before', async () => {
    const early = await coloredVideo()
    early.write('review/acts.json', [
      { name: null, scenes: [scene('Intro', 0, 1), scene('Verse 1', 1, 70)] },
    ])
    early.write('review/shots.json', [
      { ...shot('early', 50, START + 1), still: START },
      shot('blue', START + 1, START + 3),
    ])
    const opened = await open(early.folder)
    const page = await look(opened.url)
    await button(page, /^Go to 1:01/).click()
    await vi.waitFor(async () =>
      expect((await place(page)).time).toBeCloseTo(1.01, 2)
    )
    await button(page, /^Verse 1, 0:01/).click()
    await vi.waitFor(async () =>
      expect((await place(page)).time).toBeCloseTo(0.01, 2)
    )
    await button(page, /^Go to 1:01/).click()
    await button(page, 'Watch in video from 0:50').click()
    await vi.waitFor(async () => expect((await place(page)).paused).toBe(false))
    expect((await place(page)).time).toBeLessThan(0.9)
    await page.close()
    await opened.close()
    rmSync(early.folder, { recursive: true })
  })

  it('plays, and works with the keyboard', async () => {
    const page = await look()
    await button(page, 'Play the video').focus()
    await page.keyboard.press('Enter')
    await vi.waitFor(async () =>
      expect((await place(page)).time).toBeGreaterThan(0.3)
    )
    await button(page, 'Pause').press('Enter')
    expect((await place(page)).paused).toBe(true)
    await page.close()
  })

  it('has a map that can be read aloud, and that leads to what was made', async () => {
    const page = await look()
    const map = page.getByRole('navigation', { name: 'Map of the work' })
    await map.getByRole('link').first().waitFor()
    const names = await map
      .getByRole('link')
      .evaluateAll((links) =>
        links.map((link) => link.getAttribute('aria-label'))
      )
    expect(names).toContain('Renders: Verse 1, still to come')
    await map.getByRole('link', { name: 'Story: Intro' }).press('Enter')
    await page.getByRole('heading', { name: 'Foundations' }).waitFor()
    await page.getByText('Three colors.').waitFor()
    await page.close()
  })

  it('asks no other place for anything', async () => {
    await (await look(`${review.url}foundations`)).close()
    expect(elsewhere).toEqual([])
  })

  it('folds the map and the menu on a phone', async () => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    })
    await page.goto(review.url)
    await button(page, /^Story, /).click()
    await page.getByRole('link', { name: /^Story: Intro/ }).waitFor()
    const wide = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(wide).toBe(390)
    await button(page, 'Contents').click()
    await page.getByRole('link', { name: 'Storyboard' }).click()
    expect(page.url()).toContain('#storyboard')
    await page.close()
  })

  it('has a link to the story and to each document', async () => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    })
    await page.goto(review.url)
    await button(page, 'Contents').click()
    await page.getByRole('link', { name: 'The story' }).click()
    await page.getByRole('heading', { name: 'The story' }).waitFor()
    expect(await page.getByRole('cell').allTextContents()).toContain(
      'A color comes, and stays for a second'
    )
    const wide = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(wide).toBe(390)
    await button(page, 'Contents').click()
    await page.getByRole('link', { name: 'Foundations' }).click()
    await page.getByText('Three colors.').waitFor()
    expect(await page.getByText('Red, green, blue.').isVisible()).toBe(false)
    await button(page, 'Contents').click()
    await page.getByRole('link', { name: 'The words' }).click()
    await page.getByText('Red, green, blue.').waitFor()
    // Also if the address names it already
    await page.getByText('The words').last().click()
    await page.getByText('Red, green, blue.').waitFor({ state: 'hidden' })
    await button(page, 'Contents').click()
    await page.getByRole('link', { name: 'The words' }).click()
    await page.getByText('Red, green, blue.').waitFor()
    await page.close()
  })

  it('says what is not there yet, and what is wrong', async () => {
    const begun = fakeVideo()
    begun.write('review/review.json', { title: 'Paper Boat' })
    begun.record()
    const early = await open(begun.folder)
    const page = await look(early.url)
    await page.getByText('There is no video yet.').waitFor()
    await page.getByText('not agreed yet').waitFor()
    begun.write('review/acts.json', [{ scenes: [] }])
    await page.reload()
    expect(await page.getByRole('alert').innerText()).toContain('acts.json')
    await page.close()
    await early.close()
    rmSync(begun.folder, { recursive: true })
  })
})

it('is a command that shows the review until it is ended', async () => {
  const child = spawn(
    process.execPath,
    [from('../dist/cli.js'), 'open', video.folder, '--no-open'],
    { stdio: ['ignore', 'pipe', 'inherit'] }
  )
  // Or a test that fails would never end
  onTestFinished(() => void child.kill())
  const closed = new Promise((done) => child.on('close', done))
  const address = await new Promise<string>((found) =>
    child.stdout.on('data', (data) => {
      const [url] = /http:\S+/.exec(String(data)) ?? []
      if (url !== undefined) found(url)
    })
  )
  const response = await fetch(`${address}review.json`)
  expect(await response.json()).toMatchObject({
    ...{ title: 'Three Colors', video: { from: START, to: START + 3 } },
  })
  expect(await (await fetch(address)).text()).toContain('page/page.js')
  child.kill('SIGINT')
  expect(await closed).toBe(0)
})
