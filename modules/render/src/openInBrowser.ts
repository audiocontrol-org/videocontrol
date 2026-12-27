/** Opens an address in the browser that the user has chosen. */
import { spawn } from 'node:child_process'
import { once } from 'node:events'

/** The program of the system that opens an address. */
export const openerOn = (platform: NodeJS.Platform): string =>
  platform === 'darwin' ? 'open' : 'xdg-open'

export async function openInBrowser(url: string): Promise<void> {
  const opener = openerOn(process.platform)
  // On its own, so that Ctrl+C for the preview does not end the browser
  const child = spawn(opener, [url], { stdio: 'ignore', detached: true })
  child.unref()
  const [status]: unknown[] = await once(child, 'close')
  if (status !== 0) throw new Error(`"${opener}" ended with status ${status}`)
}
