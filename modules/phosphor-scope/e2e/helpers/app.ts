import { expect, test } from '@playwright/test'
import type { Download, Locator, Page, TestInfo } from '@playwright/test'
import type { Frame } from '@/e2e/helpers/media'

/** Slider labels and how many sliders have each one. */
const RANDOM_EFFECTS: [label: string, count: number][] = [
  ['Noise', 1],
  ['Grain', 1],
  ['Gate Weave', 1],
  ['Flicker', 2],
  ['Scratches', 1],
  ['Light Leaks', 1],
  ['Dust & Hair', 1],
  ['Color Fade', 1],
]

const STOP_TITLE = 'Stop Recording (R)'

let filesLoaded = 0

/** Writes a measured value to the test output. */
export function logMeasured(description: string): void {
  console.log(`${test.info().title}: ${description}`)
}

/** Opens the app without its web fonts, so that no test needs the network. */
export async function openApp(page: Page): Promise<void> {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('/')
}

export async function chooseFile(
  page: Page,
  name: string,
  buffer: Buffer
): Promise<void> {
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name, mimeType: 'audio/wav', buffer })
}

/** Loads a WAV file and waits until it is ready to play. */
export async function loadTone(page: Page, wav: Buffer): Promise<void> {
  // A new name each time shows when this file has replaced the last one
  const name = `tone-${++filesLoaded}.wav`
  await chooseFile(page, name, wav)
  await expect(page.getByText(name, { exact: true })).toBeVisible()
}

/** Sets the only slider with a label, and gives the shortcuts back their focus. */
export async function setSlider(
  page: Page,
  label: string,
  value: string
): Promise<void> {
  const slider = page.getByRole('slider', { name: label, exact: true })
  await slider.fill(value)
  await expect(slider).toHaveValue(value)
  await slider.blur()
}

/** Sets every effect that changes from frame to frame to 0. */
export async function disableRandomEffects(page: Page): Promise<void> {
  for (const [name, count] of RANDOM_EFFECTS) {
    const sliders = page.getByRole('slider', { name, exact: true })
    await expect(sliders).toHaveCount(count)
    for (const slider of await sliders.all()) {
      await slider.fill('0')
      await expect(slider).toHaveValue('0')
      // The app ignores shortcuts while an input has the focus
      await slider.blur()
    }
  }
}

export function playButton(page: Page): Locator {
  return page.getByTitle('Play/Pause (Space)')
}

export async function expectPlaying(page: Page): Promise<void> {
  await expect(playButton(page)).toHaveText('❚❚')
}

export async function expectStopped(page: Page): Promise<void> {
  await expect(playButton(page)).toHaveText('▶')
}

/** The record button while no recording is running or being saved. */
export function startButton(page: Page): Locator {
  return page.getByTitle('Start Recording (R)')
}

/** The record button while recording. */
export function stopButton(page: Page): Locator {
  return page.getByTitle(STOP_TITLE)
}

/** Collects every download from now on, so that extra ones are noticed. */
export function collectDownloads(page: Page): Download[] {
  const downloads: Download[] = []
  page.on('download', (download) => downloads.push(download))
  return downloads
}

/**
 * Clicks the stop button in the page the moment it appears. A click from the
 * test takes long enough for several frames to be recorded.
 */
export async function stopOnceRecording(page: Page): Promise<void> {
  await page.evaluate((title) => {
    const observer = new MutationObserver(() => {
      const button = document.querySelector<HTMLButtonElement>(
        `button[title="${title}"]`
      )
      if (!button) return
      observer.disconnect()
      button.click()
    })
    observer.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
    })
  }, STOP_TITLE)
}

/** Waits until the app has saved a recording or shown an error. */
export async function waitForOutcome(
  page: Page,
  downloads: Download[],
  expectedCount = 1
): Promise<void> {
  const alert = page.getByRole('alert')
  await expect
    .poll(
      async () =>
        downloads.length >= expectedCount || (await alert.count()) > 0,
      { timeout: 15_000, message: 'a download or an error' }
    )
    .toBe(true)
}

/**
 * Waits for a recording to end with everything stopped and no message, and
 * returns the path of its file. There must be no more downloads than expected.
 */
export async function savedRecording(
  page: Page,
  downloads: Download[],
  testInfo: TestInfo,
  expectedCount = 1
): Promise<string> {
  await waitForOutcome(page, downloads, expectedCount)
  expect(await page.getByRole('alert').allTextContents()).toEqual([])
  await expect(startButton(page)).toBeEnabled()
  await expectStopped(page)
  expect(await page.getByRole('status').allTextContents()).toEqual([])

  const file = testInfo.outputPath(`recording-${expectedCount}.webm`)
  await downloads[expectedCount - 1].saveAs(file)
  expect(downloads).toHaveLength(expectedCount)
  return file
}

/** Waits until the page has drawn a number of animation frames. */
export async function waitForFrames(page: Page, count: number): Promise<void> {
  await page.evaluate(
    (frames) =>
      new Promise<void>((resolve) => {
        let left = frames
        const onFrame = () => {
          if (left-- === 0) resolve()
          else requestAnimationFrame(onFrame)
        }
        requestAnimationFrame(onFrame)
      }),
    count
  )
}

/** Reads the pixels of the picture that the page shows. */
export async function capturePicture(page: Page): Promise<Frame> {
  const picture = await page.getByTestId('picture').evaluate((element) => {
    if (!(element instanceof HTMLCanvasElement)) {
      throw new Error('The picture is not a canvas')
    }
    const ctx = element.getContext('2d')
    if (!ctx) throw new Error('The picture has no 2D canvas context')

    const { width, height } = element
    const { data } = ctx.getImageData(0, 0, width, height)
    const rgb: string[] = []
    for (let i = 0; i < data.length; i += 4) {
      rgb.push(String.fromCharCode(data[i], data[i + 1], data[i + 2]))
    }
    return { width, height, rgb: btoa(rgb.join('')) }
  })
  return { ...picture, rgb: Buffer.from(picture.rgb, 'base64') }
}
