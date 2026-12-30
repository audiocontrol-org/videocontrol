/** Opens previews in a browser, as the user does. */
import type { Browser, Page } from 'playwright'
import { openPreview } from '@/index'

export interface OpenPreview {
  readonly page: Page
  /** Ends the server, but not the page. */
  stop(): Promise<void>
  close(): Promise<void>
}

interface Look {
  width?: number
  height?: number
  /** Starts with this view, as after a reload. */
  view?: { seconds: number; playing: boolean; scale: number; exact: boolean }
  /** The same, as the text that the page has saved. */
  saved?: string
  /** Does something with the page before it is opened. */
  prepare?(page: Page): Promise<unknown>
}

export async function lookAt(
  browser: Browser,
  animationFile: string,
  { width = 1440, height = 900, view, saved, prepare }: Look = {}
): Promise<OpenPreview> {
  const preview = await openPreview(animationFile)
  const context = await browser.newContext({ viewport: { width, height } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const page = await context.newPage()
  const text = saved ?? (view && JSON.stringify(view))
  if (text !== undefined) {
    await page.addInitScript(
      ([name, text]) => {
        if (sessionStorage.length === 0) sessionStorage.setItem(name, text)
      },
      ['videocontrol-preview', text]
    )
  }
  await prepare?.(page)
  await page.goto(preview.url)
  return {
    page,
    stop: preview.close,
    async close() {
      await context.close()
      await preview.close()
    },
  }
}

/** Waits until a picture is finished: this one, or any. */
export async function untilShown(page: Page, picture?: number): Promise<void> {
  const value = picture === undefined ? '' : `="${picture}"`
  await page.locator(`canvas[data-picture${value}]`).waitFor()
}

export const shownPicture = async (page: Page): Promise<number> =>
  Number(await page.locator('canvas').getAttribute('data-picture'))

export const timeShown = (page: Page): Promise<string> =>
  page.locator('#time').innerText()

/** Playing or paused, by the name of the button. */
export const isPlaying = async (page: Page): Promise<boolean> =>
  (await page.locator('#toggle').getAttribute('aria-label')) === 'Pause'

/** Waits until it plays, or no longer does. */
export const untilPlaying = (page: Page, playing: boolean): Promise<void> =>
  page.locator(`#toggle[aria-label="${playing ? 'Pause' : 'Play'}"]`).waitFor()

/** Waits until the time that is shown is later than this. */
export const untilLater = async (page: Page, time: number): Promise<void> => {
  await page.waitForFunction(
    (time) => Number(document.querySelector('#time')?.textContent) > time,
    time
  )
}

/** Marks the page, and waits until another one has taken its place. */
export async function reloadBy(page: Page, change: () => void): Promise<void> {
  await page.evaluate(() => Object.assign(window, { old: true }))
  change()
  await page.waitForFunction(() => !('old' in window))
}

declare global {
  interface Window {
    /** How many files that are not in use the page has heard of. */
    changes: number
    /** Whether the page has begun to load again. */
    leaving: boolean
  }
}

/** Counts what the server tells the page, after the page has dealt with it. */
export const watchChanges = (page: Page) =>
  page.addInitScript(() => {
    Object.assign(window, { changes: 0, leaving: false })
    Reflect.get(window, 'navigation').addEventListener(
      'navigate',
      () => (window.leaving = true)
    )
    window.EventSource = new Proxy(EventSource, {
      construct(target, args) {
        const events: EventSource = Reflect.construct(target, args)
        events.addEventListener('message', ({ data }) => {
          const { count, used } = JSON.parse(String(data))
          // After the page's own listener, which it sets a little later
          if (count > 0 && !used) setTimeout(() => window.changes++)
        })
        return events
      },
    })
  })

/** The SHA-256 of the pixels that the canvas of the page holds. */
export const canvasHash = (page: Page): Promise<string> =>
  page.locator('canvas').evaluate(async (canvas: HTMLCanvasElement) => {
    const { width, height } = canvas
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, width, height)
    if (!pixels) throw new Error('The canvas has no pixels')
    const hash = await crypto.subtle.digest('SHA-256', pixels.data)
    return [...new Uint8Array(hash)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
  })
