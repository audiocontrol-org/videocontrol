/** Ends a command on Ctrl+C and the like, after it has cleaned up. */

/** The number of each signal. The status of the process is 128 more. */
const SIGNALS = [
  ['SIGHUP', 1],
  ['SIGINT', 2],
  ['SIGTERM', 15],
] as const

type SignalName = (typeof SIGNALS)[number][0]

/** The parts of the process that are needed. */
export interface Interruptible {
  on(name: SignalName, listener: () => void): unknown
  exit(status: number): void
}

export interface Interrupt {
  /** Asks the command to stop. */
  readonly stop: AbortSignal
  /** The status of a command that a signal has stopped. */
  status(): number | undefined
}

/** How long to wait for that, in milliseconds. A page that hangs may not end. */
export const PATIENCE = 3000

/**
 * How long the same signal counts as one, in milliseconds. A terminal sends
 * Ctrl+C to all that runs in it, and npm then passes it on once more.
 */
export const ECHO = 300

/**
 * The first signal asks the command to stop. A second one ends the process at
 * once, as does a command that takes too long. What must not be left behind
 * then is removed by listeners to "exit".
 */
export function watchInterrupts(process: Interruptible): Interrupt {
  const stopping = new AbortController()
  let status: number | undefined

  let echo: SignalName | undefined

  function interrupt(name: SignalName, number: number): void {
    if (name === echo) return
    if (status !== undefined) return process.exit(status)
    const chosen = 128 + number
    status = chosen
    echo = name
    setTimeout(() => (echo = undefined), ECHO).unref()
    setTimeout(() => process.exit(chosen), PATIENCE).unref()
    stopping.abort()
  }

  for (const [name, number] of SIGNALS) {
    process.on(name, () => interrupt(name, number))
  }
  return { stop: stopping.signal, status: () => status }
}
