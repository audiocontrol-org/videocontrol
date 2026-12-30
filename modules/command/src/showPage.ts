/** Shows a page of a server on this computer until the command is stopped. */
import { once } from 'node:events'
import { errorMessage } from '@videocontrol/video-core'

/** What it needs from the process that runs the command. */
export interface Showing {
  /** For the address. */
  out: { write(text: string): unknown }
  /** For all else, such as errors. */
  err: { write(text: string): unknown }
  /** Ends the command, which then cleans up. */
  stop: AbortSignal
  openInBrowser(url: string): Promise<void>
}

export interface Page {
  readonly url: string
  close(): Promise<void>
}

/** Ends without an error when it is stopped: it has no other end. */
export async function showPage(
  { url, close }: Page,
  /** How people call it, such as "preview". */
  what: string,
  open: boolean,
  { out, err, stop, openInBrowser }: Showing
): Promise<void> {
  try {
    if (stop.aborted) return
    out.write(`${url}\n`)
    err.write(`This is the address of the ${what}. Ctrl+C ends it.\n`)
    if (open) {
      // The page works without it, so it goes on
      openInBrowser(url).catch((error: unknown) =>
        err.write(
          `Your browser could not be opened (${errorMessage(error)}). Open the address yourself.\n`
        )
      )
    }
    await once(stop, 'abort')
  } finally {
    await close()
  }
}
