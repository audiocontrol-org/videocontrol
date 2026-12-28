/** Tells how far a long work is. */

/** A stream of a process, as far as it is needed to tell a person something. */
export interface Output {
  write(text: string): unknown
  /** Whether a person sees it in a terminal. */
  readonly isTTY?: boolean
}

export interface Progress {
  show(done: number): void
  /** Ends the line that is updated, if there is one. */
  end(): void
}

/** How often to tell it, in milliseconds. */
const IN_TERMINAL = 100
const IN_LOG = 10_000

const START_OF_LINE = '\r\x1b[K'

/** Updates one line in a terminal, and else writes a line now and then. */
export function createProgress(
  output: Output,
  total: number,
  now: () => number
): Progress {
  const pause = output.isTTY ? IN_TERMINAL : IN_LOG
  let last = now()
  let lineIsOpen = false

  return {
    show(done) {
      const time = now()
      if (done < total && time - last < pause) return
      last = time
      const text = `${done} of ${total} pictures`
      output.write(output.isTTY ? START_OF_LINE + text : `${text}\n`)
      lineIsOpen = output.isTTY === true
    },
    end() {
      if (lineIsOpen) output.write('\n')
      lineIsOpen = false
    },
  }
}
