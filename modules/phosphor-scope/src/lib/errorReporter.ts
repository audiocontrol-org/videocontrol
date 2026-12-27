import { errorMessage } from '@videocontrol/video-core'

/**
 * Returns a function that runs an action that repeats many times a second. It
 * reports an error once, not on every run, and reports null when the action
 * works again.
 */
export function createErrorReporter(
  report: (error: string | null) => void
): (action: () => void) => void {
  let current: string | null = null

  return (action) => {
    let error: string | null = null
    try {
      action()
    } catch (thrown) {
      error = errorMessage(thrown)
    }
    if (error === current) return
    current = error
    report(error)
  }
}
