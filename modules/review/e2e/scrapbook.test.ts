import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import type { Page as OpenReview } from '@videocontrol/command'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { runIn } from '@/commands.fakes'
import { SAM } from '@/comments.fakes'
import { coloredVideo } from '@/e2e/colors'
import { DIRECTOR } from '@/drivers/director'
import { open } from '@/e2e/open'
import type { FakeVideo } from '@/review.fakes'

const PHONE = { width: 390, height: 780 }
const WIDE = { width: 1360, height: 900 }
const RING =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="teal"/></svg>'

let video: FakeVideo
let review: OpenReview
let empty: FakeVideo
let browser: Browser
beforeAll(async () => {
  video = await coloredVideo()
  empty = await coloredVideo()
  video.write('ring.svg', RING)
  execFileSync('ffmpeg', [
    ...['-v', 'error', '-f', 'lavfi', '-i', 'sine=d=3'],
    join(video.folder, 'tone.wav'),
  ])
  const scrap = async (group: string, name: string, ...more: string[]) => {
    const args = ['scrap', '--group', group, '--name', name, ...more]
    const { status, err } = await runIn(video.folder, args)
    if (status !== 0) throw new Error(err)
  }
  await scrap('Thoughts', 'Two boats', '--text', 'Why not two?')
  await scrap('Thoughts', 'Tone', '--file', 'tone.wav')
  await scrap('Thoughts', 'Gone', '--file', 'ring.svg', '--alt', 'Teal')
  await scrap('Films', 'First', '--file', 'video.mp4', '--note', 'Too fast')
  await scrap('Films', 'Second', '--file', 'video.mp4')
  await scrap('Films', 'Ring', '--file', 'ring.svg', '--alt', 'A teal field')
  rmSync(join(video.folder, 'review/scrapbook/gone.svg'))
  const item = { name: 'The look', scenes: [], says: 'Two ways.' }
  const options = ['First', 'Second'].map((name) => ({
    ...{ name, scrap: name.toLowerCase() },
  }))
  video.write('review/rounds.json', [
    {
      ...{ title: 'Two films', at: '2027-01-02', says: 'One choice.' },
      items: [{ id: 'look', ...item, options }],
    },
  ])
  review = await open(video.folder)
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  await review.close()
  for (const { folder } of [video, empty]) rmSync(folder, { recursive: true })
})

async function look(url = review.url, viewport = WIDE): Promise<Page> {
  const isPhone = viewport === PHONE
  const page = await browser.newPage({ viewport, hasTouch: isPhone })
  page.setDefaultTimeout(5000)
  await page.goto(`${url}scrapbook`)
  await page.getByRole('heading', { name: 'Scrapbook' }).waitFor()
  return page
}
const scrapIn = (page: Page, name: string) =>
  page.getByRole('article', { name, exact: true })
const isPlaying = (page: Page, name: string) =>
  scrapIn(page, name)
    .locator('video, audio')
    .evaluate((film: HTMLMediaElement) => !film.paused)
const button = (page: Page, scrap: string, name: string) =>
  scrapIn(page, scrap).getByRole('button', { name, exact: true })

describe('a film in the scrapbook', () => {
  it('covers nothing of its picture, and plays when that is tapped', async () => {
    const page = await look(review.url, PHONE)
    const first = scrapIn(page, 'First')
    const picture = await first.locator('video').boundingBox()
    const strip = await button(page, 'First', 'Play First').boundingBox()
    if (!picture || !strip) throw new Error('It is not there')
    expect(strip.y).toBeGreaterThanOrEqual(picture.y + picture.height - 0.5)
    expect(picture.width).toBe(PHONE.width - 40)
    // Neither does a button in the middle of it
    expect(await first.getByRole('button', { name: /^Play/ }).count()).toBe(1)
    await first.locator('video').tap()
    await button(page, 'First', 'Pause First').waitFor()
    expect(await isPlaying(page, 'First')).toBe(true)
    await page.close()
  })

  it('shows its picture and its length before it plays', async () => {
    const page = await look()
    const film = scrapIn(page, 'First').locator('video')
    expect(await film.getAttribute('poster')).toContain('scrap-first.still.jpg')
    await scrapIn(page, 'First').getByText('0:00 / 0:03').waitFor()
    await scrapIn(page, 'First').getByText('Too fast').waitFor()
    await page.close()
  })

  it('stops the others, also a sound', async () => {
    const page = await look()
    await button(page, 'First', 'Play First').click()
    await button(page, 'First', 'Pause First').waitFor()
    await button(page, 'Second', 'Play Second').click()
    await button(page, 'First', 'Play First').waitFor()
    expect(await isPlaying(page, 'Second')).toBe(true)
    await button(page, 'Tone', 'Play Tone').click()
    await button(page, 'Second', 'Play Second').waitFor()
    expect(await isPlaying(page, 'Tone')).toBe(true)
    expect(await page.getByRole('alert').count()).toBe(0)
    await page.close()
  })

  it('goes to where the slider is, and so does a sound', async () => {
    const page = await look()
    for (const name of ['First', 'Tone']) {
      const one = scrapIn(page, name)
      // It has to know the film before
      await one
        .locator('video, audio')
        .evaluate(
          (film: HTMLMediaElement) =>
            film.readyState > 0 ||
            new Promise((done) => film.addEventListener('loadedmetadata', done))
        )
      await one.getByRole('slider').fill('2')
      await one.getByText('0:02 / 0:03').waitFor()
    }
    await page.close()
  })
})

describe('a round with films', () => {
  const lookAt = async (who = DIRECTOR) => {
    const own = await open(video.folder, who)
    const page = await browser.newPage({ viewport: WIDE })
    page.setDefaultTimeout(5000)
    await page.goto(own.url)
    const choices = page.getByRole('group', { name: 'Choices: The look' })
    const named = (name: string) =>
      choices.getByRole('button', { name, exact: true })
    await named('Choose: First').waitFor()
    const done = async () => {
      await page.close()
      await own.close()
    }
    return { page, choices, named, done }
  }

  it('plays one without choosing it, and chooses one without playing it', async () => {
    const { choices, named, done } = await lookAt()
    await named('Play First').click()
    await named('Pause First').waitFor()
    expect(await named('Choose: First').getAttribute('aria-pressed')).toBe(
      'false'
    )
    await named('Choose: Second').click()
    await choices.getByText('Your answer is in').waitFor()
    expect(await named('Chosen: Second').getAttribute('aria-pressed')).toBe(
      'true'
    )
    expect(await named('Play Second').count()).toBe(1)
    // The ring is around what was chosen, but not while it plays
    const rings = choices.locator('.chosen > svg')
    expect(await rings.count()).toBe(1)
    await named('Play Second').click()
    await named('Pause Second').waitFor()
    expect(await rings.count()).toBe(0)
    await done()
  })

  it('shows them to others, and leads from one page to the other', async () => {
    const { page, choices, done } = await lookAt(SAM)
    await choices.getByRole('link', { name: 'scrapbook' }).click()
    await page.getByRole('heading', { name: 'Scrapbook' }).waitFor()
    const names = page.getByRole('article').getByRole('heading')
    // All but the one whose file is gone
    expect(await names.allInnerTexts()).toEqual([
      ...['First', 'Second', 'Ring', 'Two boats', 'Tone'],
    ])
    await scrapIn(page, 'First')
      .getByRole('link', { name: 'In round 1' })
      .click()
    await page.waitForURL(/#round-1$/)
    await done()
  })
})

describe('the page of the scrapbook', () => {
  it('is in the menu, with the newest group first', async () => {
    const page = await look()
    const menu = page.getByRole('navigation', { name: 'Contents' })
    const [, , ...links] = await menu.getByRole('link').allInnerTexts()
    expect(links.slice(0, 4)).toEqual([
      ...['Scrapbook', 'Films', 'Thoughts', 'Foundations'],
    ])
    await menu.getByRole('link', { name: 'Thoughts' }).click()
    expect(page.url()).toMatch(/#group-/)
    await page.close()
  })

  it('shows a picture alone, and a note in its own words', async () => {
    const page = await look()
    const seeIt = 'See it full screen: A teal field'
    await button(page, 'Ring', seeIt).click()
    await page.getByRole('dialog', { name: 'A teal field' }).waitFor()
    await page.keyboard.press('Escape')
    await scrapIn(page, 'Two boats').getByText('Why not two?').waitFor()
    await page.close()
  })

  it('says where a missing file belongs', async () => {
    const page = await look()
    const text = await scrapIn(page, 'Gone').innerText()
    expect(text).toContain('not on this computer: review/scrapbook/gone.svg')
    await page.close()
  })

  it('keeps an answer to a scrap, and leads back to it', async () => {
    const page = await look()
    const boats = scrapIn(page, 'Two boats')
    await boats
      .getByRole('button', { name: 'Add a comment: Two boats' })
      .click()
    await boats.getByRole('textbox').fill('Three!')
    await boats.getByRole('button', { name: 'Send' }).click()
    await boats.locator('.said', { hasText: 'Three!' }).waitFor()
    await page.goto(`${review.url}responses`)
    await page.getByText('Two boats, in the scrapbook').waitFor()
    await page.getByRole('link', { name: 'Open in the scrapbook' }).click()
    await page.waitForURL(/scrapbook#scrap-two-boats$/)
    await scrapIn(page, 'Two boats').getByText('Three!').waitFor()
    await page.close()
  })

  it('lets the director keep something, and share it again', async () => {
    const page = await look()
    const guest = await open(video.folder, SAM)
    const theirs = await look(guest.url)
    await scrapIn(theirs, 'Two boats').getByText('Why not two?').waitFor()
    const theirButtons = theirs.getByRole('button', { name: /^(Keep|Share)/ })
    expect(await theirButtons.count()).toBe(0)
    await button(page, 'Two boats', 'Keep to myself: Two boats').click()
    await scrapIn(page, 'Two boats')
      .getByText(/^Only you see this/)
      .waitFor()
    await theirs.reload()
    await scrapIn(theirs, 'First').waitFor()
    expect(await scrapIn(theirs, 'Two boats').count()).toBe(0)
    // What a round shows cannot be kept, and what is missing nobody gets
    for (const name of ['First', 'Gone'])
      expect(
        await scrapIn(page, name)
          .getByRole('button', { name: /^(Keep|Share)/ })
          .count()
      ).toBe(0)
    await button(page, 'Two boats', 'Share: Two boats').click()
    await button(page, 'Two boats', 'Keep to myself: Two boats').waitFor()
    await theirs.reload()
    await scrapIn(theirs, 'Two boats').waitFor()
    for (const one of [page, theirs]) await one.close()
    await guest.close()
  })

  it('says how to begin when it is empty, and is not there for guests', async () => {
    const { url, close } = await open(empty.folder)
    const page = await look(url)
    await page.getByText(/Nothing is in here yet.*in the chat/).waitFor()
    await page.close()
    await close()
    const guest = await open(empty.folder, SAM)
    const theirs = await browser.newPage({ viewport: WIDE })
    await theirs.goto(guest.url)
    await theirs.getByRole('link', { name: 'Foundations' }).waitFor()
    const links = theirs.getByRole('link', { name: 'Scrapbook' })
    expect(await links.count()).toBe(0)
    await theirs.close()
    await guest.close()
  })
})
