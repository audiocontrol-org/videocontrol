/** How the director decides on the page, and what others see of it. */
import { rmSync } from 'node:fs'
import type { Page as OpenReview } from '@videocontrol/command'
import { openProject } from '@videocontrol/project'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import {
  mapEntry,
  lockOf,
  propose,
  toDirection,
  toDiscovery,
} from '../../project/src/entries.fakes'
import { comment, ROBIN, SAM } from '@/comments.fakes'
import { coloredVideo } from '@/e2e/colors'
import { open } from '@/e2e/open'
import type { FakeVideo } from '@/review.fakes'

const SCENE = ['story/Verse 1', 'storyboard/Verse 1', 'renders/Verse 1']
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"/>'

let video: FakeVideo
let browser: Browser
const reviews: OpenReview[] = []
beforeAll(async () => {
  video = await coloredVideo()
  video.record(
    toDiscovery,
    toDirection,
    mapEntry({
      adds: [
        { area: 'directions', name: 'Paper' },
        ...['Intro', 'Verse 1'].map((name) => ({
          ...{ area: 'story' as const, name },
        })),
      ],
    }),
    lockOf('directions/Paper'),
    lockOf('story/Intro'),
    { ...propose('waves'), scenes: ['Intro'] }
  )
  video.write('agreements/work.json', {
    ...{ here: null, findings: {} },
    made: Object.fromEntries(
      SCENE.map((id) => [id, { file: 'video.mp4', after: 6 }])
    ),
  })
  video.write('art/waves.svg', PICTURE)
  const round = (id: string, rest: object = {}) => ({
    ...{ title: `Round about ${id}`, at: '2027-01-02', says: 'One thing.' },
    items: [
      { ...{ id, name: `The ${id}`, scenes: [], says: 'New.' }, ...rest },
    ],
  })
  const options = ['Torn', 'Folded'].map((name) => ({
    ...{ name, picture: 'art/waves.svg', alt: name },
  }))
  video.write('review/rounds.json', [
    round('sail'),
    round('oars'),
    round('waves', { options, proposal: 6 }),
  ])
  const about = (number: number, item: string) =>
    ({ type: 'item', round: number, item }) as const
  video.write('review/comments.json', [
    comment(1, ROBIN, about(1, 'sail'), { text: 'Too white' }),
    comment(2, SAM, about(2, 'oars'), { text: 'Too fast' }),
    comment(3, SAM, about(3, 'waves'), { kind: 'choice', option: 'Folded' }),
  ])
  for (const who of [ROBIN, SAM]) reviews.push(await open(video.folder, who))
  browser = await chromium.launch()
})
afterAll(async () => {
  await browser.close()
  for (const one of reviews) await one.close()
  rmSync(video.folder, { recursive: true })
})

async function look(who: 0 | 1, path = ''): Promise<Page> {
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(reviews[who].url + path)
  await page.waitForSelector('main')
  return page
}
const menuOf = (page: Page) =>
  page.getByRole('navigation', { name: 'Contents' }).innerText()
const lastEntry = async () => (await openProject(video.folder)).entries.at(-1)

it('lets others neither decide nor see the page of the director', async () => {
  const page = await look(1)
  expect(await menuOf(page)).not.toContain('Responses')
  expect(
    await page.getByRole('button', { name: /^(Lock|Decide)/ }).count()
  ).toBe(0)
  // Their choice is an answer
  await page.getByRole('button', { name: 'Choose: Torn' }).waitFor()
  await page.goto(`${reviews[1].url}responses`)
  await page.getByText('Only the director sees this page').waitFor()
  await page.close()
})

it('shows finished rounds in the archive, without forms', async () => {
  const page = await look(1, 'archive')
  const round = page.locator('#round-1')
  await round.getByText('Too white').waitFor()
  expect(await page.getByRole('textbox').count()).toBe(0)
  expect(await page.getByRole('button', { name: /^Add/ }).count()).toBe(0)
  expect(await page.locator('#round-2').count()).toBe(0)
  await page.close()
})

it('decides after saying what that opens, and shows it at once', async () => {
  const page = await look(0, 'responses')
  expect(await page.locator('main').innerText()).toContain(
    'One decision is yours, one thing can be locked'
  )
  await page.locator('.options').getByText('Sam', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Decide: Torn' }).click()
  const asked = page.getByRole('group', { name: 'Decide: Torn' })
  expect(await asked.innerText()).toContain(
    'These open and are looked at again: Intro, story.'
  )
  await asked.getByRole('button', { name: 'Not yet' }).click()
  expect(await lastEntry()).toMatchObject({ type: 'proposal' })
  await page.getByRole('button', { name: 'Decide: Torn' }).click()
  await asked.getByRole('button', { name: 'Yes' }).click()
  await page.getByText('One thing can be locked.', { exact: true }).waitFor()
  expect(await lastEntry()).toMatchObject({
    ...{ type: 'decision', decided: 'Torn', heard: 'review' },
  })
  await page.close()

  const other = await look(1)
  const waves = other.locator('#round-3-waves')
  await waves.getByText(/^Decided on .*: Torn$/).waitFor()
  expect(
    await waves.getByRole('button', { name: 'Folded', exact: true }).count()
  ).toBe(0)
  await other.close()
})

it('locks a scene where it is looked at', async () => {
  const page = await look(0)
  const old = await look(0, 'responses')
  const scene = page.locator('#scene-2')
  await scene.getByText('In review').waitFor()
  await scene.getByRole('button', { name: /^Lock: Verse 1/ }).click()
  await scene.getByRole('button', { name: 'Yes' }).click()
  await scene.getByText('Locked', { exact: true }).waitFor()
  expect(await scene.getByRole('button', { name: /^Lock/ }).count()).toBe(0)
  expect(await lastEntry()).toMatchObject({ type: 'lock', locks: SCENE })

  // A page from before does not know that
  await old.getByRole('button', { name: /^Lock: Verse 1/ }).click()
  await old.getByRole('button', { name: 'Yes' }).click()
  await old.getByText('The review has changed since').waitFor()
  await Promise.all([page.close(), old.close()])
})

it('leads to a comment in a round that is folded away', async () => {
  const page = await look(0, 'responses')
  await page.locator('.came', { hasText: 'Too fast' }).getByRole('link').click()
  await page.locator('#round-2-oars').getByText('Too fast').waitFor()
  await page.close()
})
