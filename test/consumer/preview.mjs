/**
 * Opens the preview of the animation in a browser, and then saves a module beside
 * the animation's folder. The page has to load again and to use the new module.
 */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { appendFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'

const NEWS = 'The saved module is in use'

// The project has Playwright only through the render package
const render = realpathSync('node_modules/@videocontrol/render/package.json')
const { chromium } = createRequire(render)('playwright')

const browser = await chromium.launch()
const command = spawn(
  'node_modules/.bin/videocontrol',
  ['preview', 'animation/animation.ts', '--no-open'],
  { stdio: ['ignore', 'pipe', 'inherit'] }
)
const ended = once(command, 'close')
try {
  const [url] = await Promise.race([
    once(createInterface(command.stdout), 'line', {
      signal: AbortSignal.timeout(60_000),
    }),
    ended.then(([status]) => {
      throw new Error(`The preview ended with the status ${status}`)
    }),
  ])
  const page = await browser.newPage()
  const error = page.locator('#error:not([hidden])')
  const message = page.locator('#message')
  await page.goto(url)
  // Playwright would wait for the first of the two, even while it is hidden
  await page.locator('canvas[data-picture], #error:not([hidden])').waitFor()
  if (await error.isVisible()) throw new Error(await message.innerText())

  appendFileSync('shared/shapes.ts', `\nthrow new Error('${NEWS}')\n`)
  await message.filter({ hasText: NEWS }).waitFor()
  const place = await page.locator('#place').innerText()
  if (!place.includes('shared/shapes.ts')) {
    throw new Error(`The preview names the wrong place of an error: ${place}`)
  }
} finally {
  await browser.close()
  command.kill('SIGINT')
}
const [status] = await ended
if (status !== 0) throw new Error(`Ctrl+C ended the preview with ${status}`)
