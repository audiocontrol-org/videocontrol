/** Starts the browser that draws. */
import { createRequire } from 'node:module'
import { errorMessage } from '@videocontrol/video-core'
import { chromium, type Browser } from 'playwright'

/** Without these, Chromium without a window may draw on the processor. */
const GRAPHICS_ARGS =
  process.platform === 'darwin'
    ? ['--use-angle=metal', '--enable-gpu']
    : ['--enable-gpu']

function playwrightVersion(): string {
  const require = createRequire(import.meta.url)
  const { version }: { version: string } = require('playwright/package.json')
  return version
}

export async function launchBrowser(): Promise<Browser> {
  try {
    return await chromium.launch({ args: GRAPHICS_ARGS })
  } catch (error) {
    if (!errorMessage(error).includes("Executable doesn't exist")) throw error
    const version = playwrightVersion()
    throw new Error(
      `The browser that draws the pictures is not installed. Install it with "npx playwright@${version} install chromium".`
    )
  }
}
