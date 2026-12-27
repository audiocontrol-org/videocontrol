import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  PANEL,
  chooseFile,
  collectDownloads,
  expectPlaying,
  inPicture,
  logMeasured,
  openApp,
  playButton,
  savedRecording,
  startButton,
  stopButton,
} from '@/e2e/helpers/app'
import { decodeFrame, regionStats } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'

const TONE = makeWav({ seconds: 5, leftHz: 440, rightHz: 440, amplitude: 0.8 })

/** Drops one file on the page. The type is what the browser says it is. */
async function dropFile(
  page: Page,
  file: { name: string; type: string; content: Buffer }
): Promise<void> {
  await page.evaluate(
    ({ name, type, base64 }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File([bytes], name, { type }))
      document.body.dispatchEvent(
        new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer })
      )
    },
    {
      name: file.name,
      type: file.type,
      base64: file.content.toString('base64'),
    }
  )
}

test.beforeEach(async ({ page }) => {
  await openApp(page)
})

test('dropping a text file shows an error', async ({ page }) => {
  await dropFile(page, {
    name: 'notes.txt',
    type: 'text/plain',
    content: Buffer.from('This is not audio'),
  })

  await expect(page.getByRole('alert')).toContainText(
    'Could not read notes.txt as audio'
  )
})

test('a dropped audio file with no type loads', async ({ page }) => {
  await dropFile(page, { name: 'untyped.wav', type: '', content: TONE })

  await expect(page.getByText('untyped.wav', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await playButton(page).click()
  await expectPlaying(page)
})

test('the same file can be chosen twice in a row', async ({ page }) => {
  await chooseFile(page, 'again.wav', TONE)
  await expect(page.getByText('again.wav', { exact: true })).toBeVisible()

  // The browser reports no change if the input still holds the same file
  await expect(page.locator('input[type="file"]')).toHaveValue('')
})

const PHOTO = /\/frame[^/]*\.webp$/

test('no picture appears without the photo of the oscilloscope', async ({
  page,
}) => {
  await page.route(PHOTO, (route) => route.abort())
  await page.reload()

  await expect(page.getByRole('alert')).toContainText(
    'Could not load the picture of the oscilloscope'
  )
  await expect(page.locator('canvas, input')).toHaveCount(0)
})

test('a recording right after a slow start shows the photo from its first frame', async ({
  page,
}) => {
  const downloads = collectDownloads(page)
  let photoSent = false
  await page.route(PHOTO, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    photoSent = true
    await route.continue()
  })
  await page.reload({ waitUntil: 'commit' })
  expect(photoSent).toBe(false)
  await chooseFile(page, 'early.wav', TONE)
  await startButton(page).click()
  expect(photoSent).toBe(true)
  await expect(stopButton(page)).toBeVisible()
  await page.waitForTimeout(400)
  await stopButton(page).click()

  const file = await savedRecording(page, downloads, test.info())
  const levels = [0, 0.3].map((seconds) => {
    const frame = decodeFrame(file, seconds)
    return regionStats(frame, inPicture(frame, PANEL)).mean[1]
  })
  logMeasured(`panel level ${levels[0]} at first, then ${levels[1]}`)
  expect(levels[0]).toBeGreaterThan(5)
  // Film flicker is on
  expect(Math.abs(levels[0] - levels[1])).toBeLessThan(15)
})
