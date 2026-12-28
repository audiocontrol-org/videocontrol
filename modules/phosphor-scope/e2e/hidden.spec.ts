import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import type { CDPSession } from '@playwright/test'
import { FILM_FRAME_RATE } from '@videocontrol/video-core'
import {
  STOP_TITLE,
  loadTone,
  logMeasured,
  openApp,
  startButton,
} from '@/e2e/helpers/app'
import {
  audioSeconds,
  decodeAudio,
  frameTimes,
  lengthOfPictures,
} from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'

const VISIBLE_SECONDS = 2
const HIDDEN_SECONDS = 5
/** Three film frames. Hidden pages get no animation frames for seconds. */
const MAX_GAP_MS = 125

const TONE = makeWav({
  seconds: 30,
  leftHz: 220,
  rightHz: 330,
  amplitude: 0.8,
})

test.use({
  // The other headless mode has no real tabs
  channel: 'chromium',
  launchOptions: {
    // Playwright turns off what browsers do to hidden pages
    ignoreDefaultArgs: [
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
    ],
  },
})

/**
 * Opens a page that Playwright does not control, because it makes the browser
 * treat each of its own pages as visible. Returns what sends it commands.
 */
async function openPlainPage(browser: CDPSession, url: string) {
  const { targetId } = await browser.send('Target.createTarget', { url })
  const { sessionId } = await browser.send('Target.attachToTarget', {
    targetId,
    flatten: false,
  })
  let lastId = 0
  const send = (method: string, params: object) =>
    new Promise<string>((resolve) => {
      const id = ++lastId
      const onMessage = (event: { sessionId: string; message: string }) => {
        if (event.sessionId !== sessionId) return
        if (JSON.parse(event.message).id !== id) return
        browser.off('Target.receivedMessageFromTarget', onMessage)
        resolve(event.message)
      }
      browser.on('Target.receivedMessageFromTarget', onMessage)
      void browser.send('Target.sendMessageToTarget', {
        sessionId,
        message: JSON.stringify({ id, method, params }),
      })
    })
  const evaluate = async (expression: string): Promise<unknown> => {
    const params = { expression, returnByValue: true, userGesture: true }
    const { result } = JSON.parse(await send('Runtime.evaluate', params))
    if (!result || result.exceptionDetails) {
      throw new Error(`Could not evaluate ${expression}`)
    }
    return result.result.value
  }
  return { targetId, send, evaluate }
}

test('a recording goes on while its tab is hidden', async ({
  browser,
  baseURL,
}) => {
  const downloads = test.info().outputPath('downloads')
  mkdirSync(downloads, { recursive: true })
  const wav = test.info().outputPath('hidden.wav')
  writeFileSync(wav, TONE)
  const cdp = await browser.newBrowserCDPSession()
  await cdp.send('Browser.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloads,
  })
  if (!baseURL) throw new Error('The test needs a base URL')
  const page = await openPlainPage(cdp, baseURL)
  const waitFor = (expression: string) =>
    expect.poll(() => page.evaluate(expression)).toBe(true)
  const wait = (seconds: number) =>
    new Promise((resolve) => setTimeout(resolve, seconds * 1000))
  const click = (title: string) =>
    page.evaluate(`document.querySelector('button[title="${title}"]').click()`)

  await waitFor(`document.querySelector('input[type="file"]') !== null`)
  const input = JSON.parse(
    await page.send('Runtime.evaluate', {
      expression: `document.querySelector('input[type="file"]')`,
    })
  )
  const { objectId } = input.result.result
  await page.send('DOM.setFileInputFiles', { files: [wav], objectId })
  await waitFor(`document.body.innerText.includes('hidden.wav')`)

  await click('Start Recording (R)')
  await waitFor(`document.querySelector('[title="${STOP_TITLE}"]') !== null`)
  await wait(VISIBLE_SECONDS)
  await cdp.send('Target.createTarget', { url: 'about:blank' })
  await waitFor(`document.visibilityState === 'hidden'`)
  await wait(HIDDEN_SECONDS)
  expect(await page.evaluate('document.visibilityState')).toBe('hidden')
  await cdp.send('Target.activateTarget', { targetId: page.targetId })
  await waitFor(`document.visibilityState === 'visible'`)
  await wait(VISIBLE_SECONDS)
  await click(STOP_TITLE)

  const findFile = () => readdirSync(downloads).find((f) => f.endsWith('.mp4'))
  await expect.poll(findFile, { timeout: 15_000 }).toBeDefined()
  const file = join(downloads, findFile() ?? '')
  const message = `document.querySelector('[role="status"]') === null`
  expect(await page.evaluate(message)).toBe(true)

  const times = frameTimes(file)
  const seconds = lengthOfPictures(times, FILM_FRAME_RATE)
  const largestGap = Math.max(
    ...times.slice(1).map((time, i) => (time - times[i]) * 1000)
  )
  const sound = audioSeconds(decodeAudio(file))
  logMeasured(
    `${times.length} frames in ${seconds} s, largest gap ${largestGap} ms, audio ${sound} s`
  )
  expect(seconds).toBeGreaterThan(HIDDEN_SECONDS + 2 * VISIBLE_SECONDS)
  expect(largestGap).toBeLessThan(MAX_GAP_MS)
  expect(Math.abs(times.length / seconds - FILM_FRAME_RATE)).toBeLessThan(0.5)
  expect(Math.abs(sound - seconds)).toBeLessThan(0.3)
})

test('without its timer for hidden tabs, the app asks to keep the tab visible', async ({
  page,
}) => {
  await page.route(/timer\.worker/, (route) => route.abort())
  await openApp(page)
  await loadTone(page, TONE)
  await startButton(page).click()
  await expect(page.getByRole('status')).toContainText(
    'Keep this tab visible while it records'
  )
})
