import { expect, test } from '@playwright/test'
import type { Download, Locator, Page, TestInfo } from '@playwright/test'
import { decodeFrame } from '@/e2e/helpers/media'
import type { Frame, Region } from '@/e2e/helpers/media'
import { SAMPLE_RATE } from '@/e2e/helpers/wav'
import { GLASS, layoutFrame, toPicture } from '@/lib/frame/geometry'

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

/** A smooth part of the surround beside the glass, in pixels of the photo. */
export const PANEL: Region = { x: 130, y: 300, width: 30, height: 400 }

export const STOP_TITLE = 'Stop Recording (R)'

/** Sent to a canvas each time an image is drawn on it. */
const DRAW_EVENT = 'test-draw'
const RECORDED_ATTRIBUTE = 'data-test-recorded'

let filesLoaded = 0

/** Writes a measured value to the test output. */
export function logMeasured(description: string): void {
  console.log(`${test.info().title}: ${description}`)
}

/** Makes the pictures that the app puts on its canvases countable. */
async function observePictures(page: Page): Promise<void> {
  await page.addInitScript(
    ({ event, attribute }) => {
      const context = CanvasRenderingContext2D.prototype
      context.drawImage = new Proxy(context.drawImage, {
        apply(draw, target: CanvasRenderingContext2D, args) {
          Reflect.apply(draw, target, args)
          target.canvas.dispatchEvent(new Event(event))
        },
      })
      const element = HTMLCanvasElement.prototype
      element.captureStream = new Proxy(element.captureStream, {
        apply(capture, canvas: HTMLCanvasElement, args) {
          // The first picture is on the canvas already
          let count = 1
          const show = () =>
            document.documentElement.setAttribute(attribute, String(count))
          show()
          canvas.addEventListener(event, () => {
            count++
            show()
          })
          return Reflect.apply(capture, canvas, args)
        },
      })
    },
    { event: DRAW_EVENT, attribute: RECORDED_ATTRIBUTE }
  )
}

/**
 * Opens the app without its web fonts, so that no test needs the network. The
 * audio runs at the rate of the test tones, not at that of the audio device,
 * because some tones look steady only at their own rate.
 */
export async function openApp(page: Page): Promise<void> {
  await observePictures(page)
  await page.addInitScript((sampleRate) => {
    window.AudioContext = new Proxy(AudioContext, {
      construct: (target, [options]) => new target({ sampleRate, ...options }),
    })
  }, SAMPLE_RATE)
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('/')
  // The app appears once its photo is loaded
  await expect(page.locator('input[type="file"]')).toBeAttached()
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

async function fillSlider(slider: Locator, value: string): Promise<void> {
  await slider.fill(value)
  await expect(slider).toHaveValue(value)
  // The app ignores shortcuts while an input has the focus
  await slider.blur()
}

/** Sets a slider. The last one with its label counts, which is the film's. */
export async function setSlider(
  page: Page,
  label: string,
  value: string
): Promise<void> {
  await fillSlider(
    page.getByRole('slider', { name: label, exact: true }).last(),
    value
  )
}

/** Sets every effect that changes from frame to frame to 0. */
export async function disableRandomEffects(page: Page): Promise<void> {
  for (const [name, count] of RANDOM_EFFECTS) {
    const sliders = page.getByRole('slider', { name, exact: true })
    await expect(sliders).toHaveCount(count)
    for (const slider of await sliders.all()) {
      await fillSlider(slider, '0')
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

/** Waits until the page has shown this many new pictures. */
export async function waitForPictures(
  page: Page,
  count: number
): Promise<void> {
  await page.getByTestId('picture').evaluate(
    (canvas, { pictures, event }) =>
      new Promise<void>((resolve) => {
        let left = pictures
        const onDraw = () => {
          if (--left > 0) return
          canvas.removeEventListener(event, onDraw)
          resolve()
        }
        canvas.addEventListener(event, onDraw)
      }),
    { pictures: count, event: DRAW_EVENT }
  )
}

/** How many pictures the current or last recording was given. */
export async function countRecordedPictures(page: Page): Promise<number> {
  const count = await page.locator('html').getAttribute(RECORDED_ATTRIBUTE)
  if (count === null) throw new Error('Nothing has been recorded')
  return Number(count)
}

/** The size of the picture itself, whatever size the page shows it at. */
export async function pictureSize(
  page: Page
): Promise<{ width: number; height: number }> {
  return page.getByTestId('picture').evaluate((element) => {
    if (!(element instanceof HTMLCanvasElement)) {
      throw new Error('The picture is not a canvas')
    }
    return { width: element.width, height: element.height }
  })
}

/**
 * Takes a screenshot of the picture, so that it includes styles and anything
 * that lies over it. The page must show it at its full size.
 */
export async function capturePicture(page: Page): Promise<Frame> {
  // Not the canvas itself, because its screenshot would move along with it
  const area = page.getByTestId('picture').locator('..')
  const { width, height } = await pictureSize(page)
  const box = await area.boundingBox()
  if (box?.width !== width || box.height !== height) {
    throw new Error(
      `The page shows the ${width}x${height} picture in a ${box?.width}x${box?.height} area, so a screenshot would not have every pixel`
    )
  }
  const file = test.info().outputPath('picture.png')
  await area.screenshot({ path: file })
  return decodeFrame(file, 0)
}

/** Finds an area given in pixels of the photo in a picture. */
export function inPicture(
  { width, height }: Pick<Frame, 'width' | 'height'>,
  area: Region
): Region {
  return toPicture(layoutFrame(width, height), area)
}

/** Finds an area given in shares of the glass in a picture. */
export function onGlass(
  frame: Pick<Frame, 'width' | 'height'>,
  area: Region
): Region {
  return inPicture(frame, {
    x: GLASS.x + area.x * GLASS.width,
    y: GLASS.y + area.y * GLASS.height,
    width: area.width * GLASS.width,
    height: area.height * GLASS.height,
  })
}
