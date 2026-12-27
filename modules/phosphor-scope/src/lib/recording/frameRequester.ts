export interface TimerRequest {
  id: number
  /** In milliseconds. */
  delay: number
}

export interface FrameRequesterDeps {
  requestAnimationFrame: (callback: (timestamp: number) => void) => number
  cancelAnimationFrame: (id: number) => void
  /** Asks a timer that also works in a hidden page to send the ID back. */
  requestTimer: (request: TimerRequest) => void
  /** The time now, on the clock of the animation frames. */
  now: () => number
  isHidden: () => boolean
}

/** About 60 per second, with the time that a message takes. */
const HIDDEN_DELAY_MS = 15
/** More than two animation frames at 60 Hz, which come first if there are any. */
const VISIBLE_DELAY_MS = 35

/**
 * Like requestAnimationFrame, but it goes on while the page is hidden. The
 * browser then sends no animation frames, and a timer takes over.
 */
export function createFrameRequester(deps: FrameRequesterDeps) {
  let id = 0
  let pending: { run: (timestamp: number) => void; frameId: number } | null =
    null

  function cancelFrame(cancelled: number): void {
    if (!pending || cancelled !== id) return
    deps.cancelAnimationFrame(pending.frameId)
    pending = null
  }

  return {
    /** There can be one request at a time. */
    requestFrame(callback: (timestamp: number) => void): number {
      if (pending) throw new Error('A frame has been requested already')
      const run = (timestamp: number) => {
        pending = null
        callback(timestamp)
      }
      id++
      pending = { run, frameId: deps.requestAnimationFrame(run) }
      const delay = deps.isHidden() ? HIDDEN_DELAY_MS : VISIBLE_DELAY_MS
      deps.requestTimer({ id, delay })
      return id
    },
    cancelFrame,
    /** To call when the timer sends an ID back. */
    onTimer(due: number): void {
      if (!pending || due !== id) return
      const { run } = pending
      cancelFrame(due)
      run(deps.now())
    },
  }
}
