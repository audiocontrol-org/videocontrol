import { toError } from '@videocontrol/video-core'

export type Close = () => Promise<void>

/** Closes what was opened, the last first, all of it and only once. */
export interface Closer {
  /** What is added after closing has begun is closed at once. */
  add(close: Close): void
  /** Fails with the first error of closing, after everything was closed. */
  close: Close
  /** For use after an error, which is not to be replaced by one of closing. */
  abandon: Close
}

export function createCloser(): Closer {
  const open: Close[] = []
  let closing: Promise<void> | undefined

  async function closeAll(): Promise<void> {
    const errors: Error[] = []
    for (const close of open.reverse()) {
      try {
        await close()
      } catch (error) {
        errors.push(toError(error))
      }
    }
    if (errors.length > 0) throw errors[0]
  }

  return {
    add(close) {
      if (closing) closing = closing.finally(close)
      else open.push(close)
    },
    close: () => (closing ??= closeAll()),
    abandon: () => (closing = (closing ?? closeAll()).catch(() => undefined)),
  }
}
