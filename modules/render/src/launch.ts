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

/**
 * It is left to the caller to close the browser on Ctrl+C and the like:
 * Playwright would end the process before others have cleaned up. When Node ends
 * in any other way, the browser does too.
 */
const OPTIONS = {
  args: GRAPHICS_ARGS,
  handleSIGINT: false,
  handleSIGTERM: false,
  handleSIGHUP: false,
}

export async function launchBrowser(): Promise<Browser> {
  try {
    return await chromium.launch(OPTIONS)
  } catch (error) {
    if (!errorMessage(error).includes("Executable doesn't exist")) throw error
    const version = playwrightVersion()
    // In a project of pnpm's that has Playwright only through this package, npx
    // finds it, and then not its command
    throw new Error(
      `The browser that draws the pictures is not installed. Install it with "pnpm dlx playwright@${version} install chromium".`
    )
  }
}
