import { expect, test } from '@playwright/test'
import {
  STOP_TITLE,
  capturePicture,
  disableRandomEffects,
  expectPlaying,
  loadTone,
  logMeasured,
  onGlass,
  openApp,
  pictureSize,
  startButton,
  stopButton,
  waitForPictures,
} from '@/e2e/helpers/app'
import { largestBlockDifference } from '@/e2e/helpers/media'
import { makeWav } from '@/e2e/helpers/wav'
import { layoutFrame } from '@/lib/frame/geometry'

const TONE = makeWav({
  seconds: 30,
  leftHz: 6000,
  rightHz: 6000,
  amplitude: 0.8,
})

test.beforeEach(async ({ page }) => {
  await openApp(page)
  await disableRandomEffects(page)
  await loadTone(page, TONE)
})

test('the picture goes on without a jump when a recording stops', async ({
  page,
}) => {
  // The waveform is on the screen when the recording starts, but not at its end
  await page.keyboard.press('1')
  await page.keyboard.press('Space')
  await expectPlaying(page)
  await waitForPictures(page, 12)
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await waitForPictures(page, 4)
  await page.keyboard.press('3')
  await waitForPictures(page, 24)

  // The middle of the screen, which only the waveform crosses
  const area = onGlass(
    { width: 1920, height: 1080 },
    { x: 0.3, y: 0.4, width: 0.2, height: 0.2 }
  )
  const middle = {
    x: Math.round(area.x),
    y: Math.round(area.y),
    width: Math.round(area.width),
    height: Math.round(area.height),
  }
  // Read inside the page, because the jump may last for only a few frames
  const levels = await page.getByTestId('picture').evaluate(
    (canvas, { area, stopTitle }) =>
      new Promise<number[]>((resolve, reject) => {
        const ctx =
          canvas instanceof HTMLCanvasElement ? canvas.getContext('2d') : null
        const stop = document.querySelector<HTMLButtonElement>(
          `button[title="${stopTitle}"]`
        )
        if (!ctx || !stop) {
          reject(new Error('There is no picture or no recording'))
          return
        }
        const brightest: number[] = []
        const onFrame = () => {
          const { data } = ctx.getImageData(
            area.x,
            area.y,
            area.width,
            area.height
          )
          let level = 0
          for (let i = 1; i < data.length; i += 4) {
            level = Math.max(level, data[i])
          }
          if (brightest.push(level) === 5) stop.click()
          if (brightest.length < 20) requestAnimationFrame(onFrame)
          else resolve(brightest)
        }
        requestAnimationFrame(onFrame)
      }),
    { area: middle, stopTitle: STOP_TITLE }
  )

  logMeasured(`brightest levels ${levels}`)
  const before = Math.max(...levels.slice(0, 5))
  expect(Math.max(...levels.slice(5))).toBeLessThanOrEqual(before + 2)
})

test('a picture that cannot be drawn shows an error until it can', async ({
  page,
}) => {
  const alert = page.getByRole('alert')
  const original = await page.evaluateHandle(() => {
    const { drawImage } = CanvasRenderingContext2D.prototype
    CanvasRenderingContext2D.prototype.drawImage = () => {
      throw new Error('canvas lost')
    }
    return drawImage
  })
  await expect(alert).toContainText('Could not draw the picture: canvas lost')

  await original.evaluate((drawImage) => {
    CanvasRenderingContext2D.prototype.drawImage = drawImage
  })
  await expect(alert).toHaveCount(0)
})

test('a picture that fails halfway leaves nothing behind', async ({ page }) => {
  await waitForPictures(page, 12)
  const before = await capturePicture(page)

  // The film's vignette comes near the end, with the picture clipped and moved
  const { width } = layoutFrame(before.width, before.height)
  const restore = await page.evaluateHandle((vignetteWidth) => {
    const { drawImage } = CanvasRenderingContext2D.prototype
    CanvasRenderingContext2D.prototype.drawImage = new Proxy(drawImage, {
      apply(target, ctx, args) {
        if (args[0].width === vignetteWidth) throw new Error('canvas lost')
        return Reflect.apply(target, ctx, args)
      },
    })
    return () => {
      CanvasRenderingContext2D.prototype.drawImage = drawImage
    }
  }, Math.round(width))
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('canvas lost')
  await restore.evaluate((undo) => undo())
  await expect(alert).toHaveCount(0)
  await waitForPictures(page, 1)

  const after = await capturePicture(page)
  expect(largestBlockDifference(before, after, 120)).toBeLessThan(0.5)
})

test('choosing another format does not change a running recording', async ({
  page,
}) => {
  await startButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  await page.getByRole('button', { name: 'Shorts' }).click()
  await waitForPictures(page, 1)
  expect(await pictureSize(page)).toEqual({ width: 1920, height: 1080 })

  await stopButton(page).click()
  await waitForPictures(page, 1)
  expect(await pictureSize(page)).toEqual({ width: 1080, height: 1920 })
})
