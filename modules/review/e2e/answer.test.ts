/** How people answer on the page. The people are made up. */
import { rmSync } from 'node:fs'
import type { Page as OpenReview } from '@videocontrol/command'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, describe as group, expect, it } from 'vitest'
import { readComments } from '@/commentsFile'
import { KEY, MIKA, SAM } from '@/comments.fakes'
import { COLORS, coloredVideo, START } from '@/e2e/colors'
import { openLocally } from '@/drivers/local'
import { open } from '@/e2e/open'
import { describe } from '@/review'
import type { FakeVideo } from '@/review.fakes'
import type { Account } from '@/view'

const MACHINE = 'It rows like a machine'
const VISITOR: Account = { ...SAM, id: 'visitor', mayWrite: false }
const svg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="${color}"/></svg>`

let video: FakeVideo
let browser: Browser
const reviews: OpenReview[] = []
let sam: string
let mika: string
let visitor: string
beforeAll(async () => {
  video = await coloredVideo()
  for (const color of ['gray', 'pink', 'teal'])
    video.write(`art/${color}.svg`, svg(color))
  const picture = (color: string) => ({
    picture: `art/${color}.svg`,
    alt: color,
  })
  const item = (id: string, rest: object) => ({
    ...{ id, name: `The ${id}`, scenes: ['Verse 1'], says: 'It is new.' },
    ...rest,
  })
  video.write('review/rounds.json', [
    {
      ...{ title: 'Oars', at: '2027-01-02', says: 'Two things.' },
      items: [
        item('oars', { shot: COLORS[1], before: picture('gray') }),
        item('storm', {
          options: [
            { name: 'Torn', ...picture('pink') },
            { name: 'Folded', ...picture('teal') },
          ],
        }),
      ],
    },
  ])
  for (const who of [SAM, MIKA, VISITOR])
    reviews.push(await open(video.folder, who))
  ;[sam, mika, visitor] = reviews.map(({ url }) => url)
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  for (const one of reviews) await one.close()
  rmSync(video.folder, { recursive: true })
})

async function look(address: string): Promise<Page> {
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(address)
  await page.waitForSelector('#round-1')
  return page
}
const oars = (page: Page) => page.locator('#round-1-oars')
const storm = (page: Page) => page.locator('#round-1-storm')
const press = (part: ReturnType<typeof oars>, name: string | RegExp) =>
  part.getByRole('button', { name }).click()
const menuOf = (page: Page) =>
  page.getByRole('navigation', { name: 'Contents' }).innerText()

const post = (address: string, body: string, headers = {}) =>
  fetch(`${address}comments`, { method: 'POST', headers, body })

const thumb = (part: ReturnType<typeof oars>, name: string) =>
  part.getByRole('button', { name: new RegExp(`^Thumbs ${name}`) })
const isPressed = (part: ReturnType<typeof oars>, name: string) =>
  thumb(part, name).getAttribute('aria-pressed')

group('an answer', () => {
  it('is one tap, and shows what others said, and not before', async () => {
    const theirs = await look(mika)
    await thumb(oars(theirs), 'down').click()
    const line = oars(theirs).getByPlaceholder('What would you change?')
    await line.and(theirs.locator(':focus')).waitFor()
    await line.fill(MACHINE)
    await line.press('Enter')
    await oars(theirs).locator('.said', { hasText: MACHINE }).waitFor()
    expect(await line.inputValue()).toBe('')

    const page = await look(sam)
    expect(await oars(page).innerText()).toContain(
      'Mika has answered. You see it after your own answer.'
    )
    // Nor is it there and only hidden
    const sent = await (await fetch(`${sam}review.json`)).text()
    expect(sent).not.toContain(MACHINE)
    expect(await page.content()).not.toContain(MACHINE)
    expect(await menuOf(page)).toContain('0 of 2 answered')

    await thumb(oars(page), 'up').click()
    await oars(page).getByText(MACHINE).waitFor()
    expect(await oars(page).locator('.thumbs').innerText()).toMatch(
      /^You\s+Mika$/
    )
    expect(await menuOf(page)).toContain('1 of 2 answered')
    expect(await readComments(video.folder)).toMatchObject([
      { by: { id: 'mika' }, kind: 'dislike', text: '' },
      { by: { id: 'mika' }, kind: 'text', text: MACHINE },
      { by: { id: 'sam' }, kind: 'like', text: '' },
    ])
    await Promise.all([theirs.close(), page.close()])
  })

  it('can be taken back, and hides the others again', async () => {
    const page = await look(sam)
    const up = thumb(oars(page), 'up')
    expect(await isPressed(oars(page), 'up')).toBe('true')
    await up.click()
    await oars(page).getByText('Mika has answered').waitFor()
    expect(await isPressed(oars(page), 'up')).toBe('false')
    expect(await page.content()).not.toContain(MACHINE)
    await page.reload()
    await oars(page).getByText('Mika has answered').waitFor()
    await thumb(oars(page), 'down').click()
    await oars(page).getByText('You and Mika').waitFor()
    await page.close()
  })

  it('goes back to what it was if it does not arrive', async () => {
    const page = await look(sam)
    await page.route('**/comments', (route) => route.abort())
    await thumb(oars(page), 'up').click()
    await oars(page).getByRole('alert').waitFor()
    expect(await isPressed(oars(page), 'down')).toBe('true')
    expect(await isPressed(oars(page), 'up')).toBe('false')
    await page.close()
  })

  it('needs no more than words', async () => {
    const page = await look(sam)
    const shot = page.locator('#storyboard .shot').nth(1)
    const send = shot.getByRole('button', { name: 'Send' })
    await press(shot, /^Add a comment/)
    await shot.getByRole('textbox').fill('  ')
    expect(await send.count()).toBe(0)
    await shot.getByRole('textbox').fill('What about')
    await shot.getByRole('textbox').press('Shift+Enter')
    await shot.getByRole('textbox').pressSequentially('a whale?')
    await send.click()
    await shot.locator('.said').waitFor()
    expect(await shot.locator('.said').innerText()).toBe(
      'You What about\na whale?'
    )
    expect((await readComments(video.folder)).at(-1)).toMatchObject({
      ...{ kind: 'text', text: 'What about\na whale?' },
    })
    await page.close()
  })

  it('is kept in the browser until it is sent', async () => {
    const page = await look(sam)
    const shot = page.locator('#storyboard .shot').first()
    await press(shot, /^Add a comment/)
    await shot.getByRole('textbox').fill('Half a thought')
    await page.reload()
    // What was begun is there without looking for it
    await shot.getByRole('textbox').waitFor()
    expect(await shot.getByRole('textbox').inputValue()).toBe('Half a thought')

    // It is not lost either if it does not arrive
    await page.route('**/comments', (route) => route.abort())
    await press(shot, 'Send')
    await shot.getByText('Your words are still here').waitFor()
    expect(await shot.getByRole('textbox').inputValue()).toBe('Half a thought')
    await page.unroute('**/comments')
    await press(shot, 'Send again')
    await shot.locator('.said', { hasText: 'Half a thought' }).waitFor()

    await page.reload()
    await shot.locator('.said', { hasText: 'Half a thought' }).waitFor()
    await press(shot, /^Add a comment/)
    expect(await shot.getByRole('textbox').inputValue()).toBe('')
    await page.close()
  })

  it('can be a choice, and another one later', async () => {
    const page = await look(sam)
    const pressed = () =>
      storm(page).locator('[aria-pressed="true"]').allInnerTexts()
    const choose = { Torn: 'Choose: Torn', Folded: 'Choose: Folded' }
    expect(await pressed()).toEqual([])
    for (const [name, then, text] of [
      [choose.Torn, 'Chosen: Torn', 'Chosen'],
      ['Neither of them', 'Neither of them', 'Neither of them'],
      [choose.Folded, 'Chosen: Folded', 'Chosen'],
    ]) {
      await press(storm(page), name)
      await storm(page)
        .getByRole('button', { name: then, pressed: true })
        .and(page.locator(':enabled'))
        .waitFor()
      expect(await pressed()).toEqual([text])
    }
    await page.reload()
    await storm(page).getByText('Your answer is in').waitFor()
    await storm(page).getByRole('button', { name: 'Chosen: Folded' }).waitFor()
    expect(await storm(page).getByText('You', { exact: true }).count()).toBe(1)
    // There is no thumb where something can be chosen
    expect(await thumb(storm(page), 'up').count()).toBe(0)
    await page.close()
  })
})

it('about a scene can be written while the video goes on', async () => {
  const page = await look(sam)
  const now = page.locator('#scene-now')
  await press(now, /^Add a comment/)
  await now.getByRole('textbox').fill('Slower')
  // The video begins with this scene, and the one before is chosen by the time
  await page.locator('video').evaluate((player: HTMLVideoElement) => {
    Object.defineProperty(player, 'currentTime', { value: -30 })
    player.dispatchEvent(new Event('timeupdate'))
  })
  await page.locator('.controls').getByText('0:30').waitFor()
  expect(await now.locator('h3').innerText()).toBe('Verse 1')
  expect(await now.getByRole('textbox').inputValue()).toBe('Slower')
  await now.getByRole('textbox').fill('')
  await now.getByRole('textbox').blur()
  await now.getByRole('heading', { name: 'Intro' }).waitFor()
  await page.close()
})

group('the round', () => {
  it('shows how it was, and leads to the video', async () => {
    const page = await look(sam)
    const source = () => oars(page).locator('img').first().getAttribute('src')
    const now = await source()
    expect(now).toContain('still-')
    await press(oars(page), 'Before')
    expect(await source()).toContain('.svg')
    await press(oars(page), 'Now')
    expect(await source()).toBe(now)
    await press(oars(page), /^Watch from/)
    // The second shot begins a second after the video
    await page
      .locator('.now')
      .getByText(`1:0${START - 59}`)
      .waitFor()
    await page.close()
  })

  it('gives no form to somebody who can only look', async () => {
    const page = await look(visitor)
    expect(await page.getByRole('textbox').count()).toBe(0)
    for (const name of ['Add a comment', 'Thumbs'])
      expect(
        await page
          .getByRole('button', { name, disabled: false })
          .and(page.locator(':enabled'))
          .count()
      ).toBe(0)
    expect(await menuOf(page)).not.toContain('answered')
    const torn = storm(page).getByRole('button', { name: 'Choose: Torn' })
    expect(await torn.isDisabled()).toBe(true)
    await page.close()
  })
})

it('takes nothing from another website, and nothing endless', async () => {
  const before = await readComments(video.folder)
  const like = JSON.stringify({
    ...{ about: { type: 'video' }, kind: 'like', option: null, text: '' },
    version: (await describe(video.folder)).shown?.version.name,
    ...{ edition: null, key: KEY },
  })
  const origin = new URL(sam).origin
  expect((await post(sam, like)).status).toBe(403)
  expect(
    (await post(sam, like, { origin: 'http://elsewhere.test' })).status
  ).toBe(403)
  expect((await post(sam, 'a'.repeat(200_000), { origin })).status).toBe(413)
  expect(await readComments(video.folder)).toEqual(before)
  expect((await post(sam, like, { origin })).status).toBe(200)
  expect(await readComments(video.folder)).toHaveLength(before.length + 1)
})

it('has the same address each time, so that drafts are found again', async () => {
  const first = await openLocally(video.folder)
  await first.close()
  const again = await openLocally(video.folder)
  await again.close()
  expect(again.url).toBe(first.url)
})
