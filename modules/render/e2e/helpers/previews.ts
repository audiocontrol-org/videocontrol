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
}

export async function lookAt(
  browser: Browser,
  sceneFile: string,
  { width = 1440, height = 900, view }: Look = {}
): Promise<OpenPreview> {
  const preview = await openPreview(sceneFile)
  const context = await browser.newContext({ viewport: { width, height } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const page = await context.newPage()
  if (view) {
    await page.addInitScript(
      ([name, text]) => {
        if (sessionStorage.length === 0) sessionStorage.setItem(name, text)
      },
      ['videocontrol-preview', JSON.stringify(view)]
    )
  }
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
