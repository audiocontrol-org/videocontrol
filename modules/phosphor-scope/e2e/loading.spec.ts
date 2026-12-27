import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  chooseFile,
  expectPlaying,
  openApp,
  playButton,
} from '@/e2e/helpers/app'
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
