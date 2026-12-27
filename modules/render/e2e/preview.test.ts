import type { Browser, Page } from 'playwright'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { openFrames } from '@/browser'
import { sha256 } from '@/e2e/helpers/hash'
import {
  canvasHash,
  isPlaying,
  lookAt,
  shownPicture,
  timeShown,
  untilLater,
  untilPlaying,
  untilShown,
  type OpenPreview,
} from '@/e2e/helpers/previews'
import {
  createSceneFolder,
  EXAMPLE,
  type SceneFolder,
} from '@/e2e/helpers/scenes'
import { launchBrowser } from '@/launch'

const FULL = { seconds: 0, playing: false, scale: 1, exact: false }

let browser: Browser
let folder: SceneFolder
let preview: OpenPreview | undefined

beforeAll(async () => {
  folder = createSceneFolder()
  browser = await launchBrowser()
})
afterEach(async () => {
  await preview?.close()
  preview = undefined
})
afterAll(async () => {
  await browser.close()
  folder.remove()
})

async function look(...[file, how]: [string, Parameters<typeof lookAt>[2]?]) {
  preview = await lookAt(browser, file, how)
  return preview.page
}

const goTo = (page: Page, picture: number) =>
  page.locator('#slider').fill(String(picture))

describe('the picture of the preview', () => {
  it('is that of the export at full size, also after playing', async () => {
    const source = await openFrames(EXAMPLE)
    const exported = sha256(await source.frame(100))
    await source.close()

    const page = await look(EXAMPLE, { view: FULL })
    await untilShown(page, 0)
    await goTo(page, 100)
    await untilShown(page, 100)
    expect(await canvasHash(page)).toBe(exported)

    await page.locator('#toggle').click()
    await page.waitForTimeout(1500)
    await goTo(page, 101)
    await page.keyboard.press('ArrowLeft')
    await goTo(page, 100)
    await untilShown(page, 100)
    expect(await canvasHash(page)).toBe(exported)
  })

  it('is seen as it is, pixel for pixel, with nothing over it', async () => {
    const page = await look(EXAMPLE, {
      width: 2000,
      height: 1300,
      view: { ...FULL, seconds: 100 / 24, exact: true },
    })
    await untilShown(page, 100)
    const canvas = page.locator('canvas')
    const screenshot = (await canvas.screenshot()).toString('base64')
    const different = await canvas.evaluate(
      async (canvas: HTMLCanvasElement, png) => {
        const { width, height } = canvas
        const response = await fetch(`data:image/png;base64,${png}`)
        const seen = await createImageBitmap(await response.blob())
        if (seen.width !== width || seen.height !== height) {
          return `${seen.width}x${seen.height}`
        }
        const pen = new OffscreenCanvas(width, height).getContext('2d')
        pen?.drawImage(seen, 0, 0)
        const one = pen?.getImageData(0, 0, width, height).data
        const two = canvas
          .getContext('2d')
          ?.getImageData(0, 0, width, height).data
        if (!one || !two) throw new Error('There are no pixels')
        return one.filter((value, i) => value !== two[i]).length
      },
      screenshot
    )
    expect(different).toBe(0)
  })

  it.each([
    [1440, 900],
    [700, 800],
    [1600, 500],
  ])('fits a window of %d by %d', async (width, height) => {
    const page = await look(EXAMPLE, { width, height })
    await untilShown(page)
    const box = await page.locator('canvas').boundingBox()
    const controls = await page.locator('footer').boundingBox()
    if (!box || !controls) throw new Error('Something is not visible')
    expect(box.width / box.height).toBeCloseTo(16 / 9, 1)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(controls.y)
    expect(controls.y + controls.height).toBeLessThanOrEqual(height)
    for (const button of await page.locator('button').all()) {
      const place = await button.boundingBox()
      if (!place) throw new Error('A button is not visible')
      expect(place.x + place.width).toBeLessThanOrEqual(width)
    }
  })
})

/** What is heard, by the browser's own report and apart from our code. */
const watchSound = (page: Page) =>
  page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      from = 0,
      ...rest
    ) {
      const { context } = this
      if (!(context instanceof AudioContext)) throw new Error('Not live')
      Object.assign(window, {
        starts: (window.starts ?? 0) + 1,
        heardNow() {
          const { contextTime = 0 } = context.getOutputTimestamp()
          return from + contextTime - when
        },
      })
      start.call(this, when, from, ...rest)
    }
    const stop = AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.stop = function (...when) {
      window.stops = (window.stops ?? 0) + 1
      stop.apply(this, when)
    }
  })

/** Waits until so much of the scene is heard. */
const untilHeard = async (page: Page, seconds: number) => {
  await page.waitForFunction(
    (seconds) => 'heardNow' in window && window.heardNow() > seconds,
    seconds
  )
}

declare global {
  interface Window {
    heardNow(): number
    shownSince(since: number): number[]
    /** How often a sound was started, and stopped again. */
    starts?: number
    stops?: number
  }
}

/** The picture and the sound at the same moment. */
const moment = (page: Page) =>
  page.evaluate(() => ({
    heard: window.heardNow(),
    picture: Number(document.querySelector('canvas')?.dataset.picture),
    time: Number(document.querySelector('#time')?.textContent),
  }))

/** A scene that takes at least 150 ms for a picture. */
const slowScene = () =>
  folder.change(
    'slow',
    `{ create(stage) {
      const draw = crossing.create(stage)
      return (time) => {
        const end = performance.now() + 150
        draw(time)
        while (performance.now() < end);
      }
    } }`
  )

describe('playing', () => {
  it('stays with the sound when drawing is slow', async () => {
    const page = await look(slowScene(), { prepare: watchSound })
    await untilShown(page)
    await page.locator('canvas').evaluate((canvas) => {
      const times: number[] = []
      new MutationObserver(() => times.push(performance.now())).observe(
        canvas,
        { attributes: true }
      )
      Object.assign(window, {
        shownSince: (since: number) => times.filter((time) => time > since),
      })
    })
    await page.locator('#toggle').click()
    await untilHeard(page, 3)
    const { heard, picture, time } = await moment(page)
    expect(Math.abs(heard - picture / 24)).toBeLessThan(0.25)
    expect(Math.abs(heard - time)).toBeLessThan(0.1)

    // The page says what can be seen from outside, however busy the computer is
    const { said, seen } = await page.evaluate(() => ({
      said: document.querySelector('#drawn')?.textContent ?? '',
      seen: window.shownSince(performance.now() - 2000).length / 2,
    }))
    const [, perSecond] = /, (\d+) of 24 pictures a second$/.exec(said) ?? []
    expect(Math.abs(Number(perSecond) - seen)).toBeLessThanOrEqual(1)
    expect(Number(perSecond)).toBeLessThanOrEqual(7)
  })

  it('counts only pictures that are finished, and lets none queue up', async () => {
    const heavy = folder.change(
      'heavy',
      '{ effects: Array.from({ length: 8 }, () => crossing.effects[0]) }'
    )
    const page = await look(heavy, { view: FULL })
    await untilShown(page)
    await page.locator('#toggle').click()
    // Reading a pixel waits for everything that was queued before. Other
    // programs use the chip too, so it is set against the time of a picture
    const queued = await page.locator('canvas').evaluate(async (canvas) => {
      if (!(canvas instanceof HTMLCanvasElement)) throw new Error('No canvas')
      const slider = document.querySelector('input')
      const toggle = document.querySelector('#toggle')
      if (!slider || !toggle) throw new Error('No controls')
      const nextShown = () =>
        new Promise<number>((done, fail) => {
          const observer = new MutationObserver(([change]) => {
            if (change.target === canvas) done(performance.now())
            else if (toggle.ariaLabel === 'Pause') return
            else fail(new Error('The scene ended before enough was drawn'))
            observer.disconnect()
          })
          observer.observe(canvas, { attributes: true })
          observer.observe(toggle, { attributeFilter: ['aria-label'] })
        })
      const shares: number[] = []
      for (let i = 0; i < 3; i++) {
        // From the beginning, so that the scene does not end meanwhile
        slider.value = '0'
        slider.dispatchEvent(new Event('input'))
        const first = await nextShown()
        for (let n = 0; n < 4; n++) await nextShown()
        const last = await nextShown()
        canvas.getContext('2d')?.getImageData(0, 0, 1, 1)
        shares.push((performance.now() - last) / ((last - first) / 5))
      }
      return shares.sort((a, b) => a - b)
    })
    // Without the wait, three pictures and more are queued in each sample. One
    // sample may have waited for another program
    expect(queued[1], queued.join()).toBeLessThan(2)
  })

  it('ends on the last picture, though the sound is longer', async () => {
    const short = folder.change('short', '{ seconds: 2 }')
    const page = await look(short)
    await untilShown(page)
    await goTo(page, 30)
    await page.locator('#toggle').click()
    await untilPlaying(page, true)
    await untilPlaying(page, false)
    await untilShown(page, 47)
    expect(await timeShown(page)).toBe('1.96')

    await page.keyboard.press(' ')
    await untilPlaying(page, true)
    expect(Number(await timeShown(page))).toBeLessThan(1)
  })

  it('goes on from another place, exactly', async () => {
    const page = await look(EXAMPLE, { prepare: watchSound })
    await untilShown(page)
    await page.locator('#toggle').click()
    await untilHeard(page, 0.3)
    await goTo(page, 96)
    await untilHeard(page, 4.2)
    const { heard, time } = await moment(page)
    expect(heard).toBeLessThan(6)
    expect(Math.abs(heard - time)).toBeLessThan(0.1)
    expect(await isPlaying(page)).toBe(true)
  })

  it('starts the sound once for each move of the slider, and only one', async () => {
    const page = await look(slowScene(), { prepare: watchSound })
    await untilShown(page)
    await page.locator('#toggle').click()
    await untilHeard(page, 0.2)
    const box = await page.locator('#slider').boundingBox()
    if (!box) throw new Error('The slider is not visible')
    for (let i = 1; i <= 5; i++) {
      await page.mouse.move(box.x + 200 * i, box.y + box.height / 2)
      await page.mouse.down()
      // Meanwhile the sound goes on, and the slider with it
      const time = Number(await timeShown(page))
      await untilLater(page, time + 0.2)
      await page.mouse.up()
      // A busy page can still have the slider where the sound was before
      await page.locator('#slider').evaluate((slider) => {
        if (!(slider instanceof HTMLInputElement)) throw new Error('No slider')
        slider.valueAsNumber -= 3
        slider.dispatchEvent(new Event('change'))
      })
      const { starts, stops } = await page.evaluate(() => ({
        starts: window.starts,
        stops: window.stops,
      }))
      expect(starts).toBe(1 + i)
      expect(stops).toBe(i)
    }
    expect(await isPlaying(page)).toBe(true)
  })
})

describe('a sound that the browser holds back', () => {
  /**
   * Opens a page that should play. Playwright's own look at a page counts as a
   * click, so the page has to tell by itself that the browser has refused.
   */
  async function refused(): Promise<Page> {
    let told: Promise<unknown> | undefined
    const page = await look(folder.change('refused', '{}'), {
      view: { ...FULL, scale: 0.5, seconds: 2, playing: true },
      async prepare(page) {
        await page.addInitScript(() => {
          new MutationObserver(() => {
            const text = document.querySelector('#notice')?.textContent
            if (text) console.log(text)
          }).observe(document, { childList: true, subtree: true })
        })
        told = page.waitForEvent('console', (message) =>
          message.text().includes('Press Play to go on')
        )
      },
    })
    await told
    return page
  }

  it('can be started with Play, and the page says so', async () => {
    const page = await refused()
    expect(await isPlaying(page)).toBe(false)
    expect(await timeShown(page)).toBe('2.00')
    await page.getByRole('button', { name: 'Play' }).click()
    await untilLater(page, 2.2)
    expect(await page.getByRole('status').innerText()).toBe('')
  })

  it('stays off after a save when only the slider was moved', async () => {
    const page = await refused()
    await goTo(page, 100)
    await untilShown(page, 100)
    await page.evaluate(() => Object.assign(window, { old: true }))
    folder.change('refused', '{ seed: 5 }')
    await page.waitForFunction(() => !('old' in window))
    await untilShown(page, 100)
    const saved = await page.evaluate(() => Object.values(sessionStorage)[0])
    expect(JSON.parse(String(saved))).toMatchObject({ playing: false })
    expect(await isPlaying(page)).toBe(false)
  })
})

describe('the keys', () => {
  it('do one thing, whatever was clicked before', async () => {
    const page = await look(EXAMPLE)
    await untilShown(page, 0)
    // The slider first, and then buttons that would act on a key themselves
    const parts = [
      page.locator('#slider'),
      page.getByRole('button', { name: 'Copy time' }),
      page.getByRole('button', { name: 'One picture back' }),
      page.getByRole('button', { name: 'Pixel for pixel' }),
    ]
    for (const part of parts) {
      await part.click()
      const before = Number(await page.locator('#slider').inputValue())
      await page.keyboard.press('ArrowRight')
      await untilShown(page, before + 1)
      await page.keyboard.press('ArrowRight')
      await untilShown(page, before + 2)
      await page.keyboard.press('ArrowLeft')
      await untilShown(page, before + 1)
      expect(await isPlaying(page)).toBe(false)

      const pressed = await part.getAttribute('aria-pressed')
      await page.keyboard.press(' ')
      await untilPlaying(page, true)
      await page.keyboard.press(' ')
      await untilPlaying(page, false)
      expect(await part.getAttribute('aria-pressed')).toBe(pressed)
      expect(await shownPicture(page)).toBeGreaterThan(before)
    }
  })

  it('leaves the enter key to the button that has the focus', async () => {
    const page = await look(EXAMPLE)
    await untilShown(page, 0)
    await page.getByRole('button', { name: 'One picture forward' }).focus()
    await page.keyboard.press('Enter')
    await untilShown(page, 1)
  })

  it('gives a time to copy', async () => {
    const page = await look(EXAMPLE)
    await untilShown(page, 0)
    await goTo(page, 100)
    await page.getByRole('button', { name: 'Copy time' }).click()
    await page.getByRole('button', { name: 'Copied' }).waitFor()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '4.17'
    )
  })
})
