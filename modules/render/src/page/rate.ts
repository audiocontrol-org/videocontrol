/** How many pictures a second are finished. All times are in milliseconds. */

/** Only what is this recent counts. */
const WINDOW = 2000
/** Too little time to say anything about a second. */
const LEAST = 500

export interface Rate {
  /** Forgets everything before now. */
  start(now: number): void
  /** Counts a picture that is finished. */
  add(now: number): void
  /** Undefined until there is enough to go by. */
  perSecond(now: number): number | undefined
}

export function createRate(): Rate {
  let started = Infinity
  let finished: number[] = []

  return {
    start(now) {
      started = now
      finished = []
    },
    add: (now) => void finished.push(now),
    perSecond(now) {
      const span = Math.min(WINDOW, now - started)
      if (span < LEAST) return undefined
      finished = finished.filter((time) => time > now - WINDOW)
      return (finished.length * 1000) / span
    },
  }
}
