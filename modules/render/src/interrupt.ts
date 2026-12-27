/** Ends a command on Ctrl+C and the like, after it has cleaned up. */

/** The number of each signal. The status of the process is 128 more. */
const SIGNALS = { SIGHUP: 1, SIGINT: 2, SIGTERM: 15 } as const

type SignalName = keyof typeof SIGNALS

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
 * The first signal asks the command to stop. A second one ends the process at
 * once, as does a command that takes too long. What must not be left behind
 * then is removed by listeners to "exit".
 */
export function watchInterrupts(process: Interruptible): Interrupt {
  const stopping = new AbortController()
  let status: number | undefined

  function interrupt(name: SignalName): void {
    if (status !== undefined) return process.exit(status)
    const chosen = 128 + SIGNALS[name]
    status = chosen
    setTimeout(() => process.exit(chosen), PATIENCE).unref()
    stopping.abort()
  }

  process.on('SIGHUP', () => interrupt('SIGHUP'))
  process.on('SIGINT', () => interrupt('SIGINT'))
  process.on('SIGTERM', () => interrupt('SIGTERM'))
  return { stop: stopping.signal, status: () => status }
}
