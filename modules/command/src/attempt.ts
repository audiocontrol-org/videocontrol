import { errorMessage } from '@videocontrol/video-core'

/** Does the work of a command. Returns the status to end with. */
export async function attempt(
  work: () => Promise<void>,
  err: { write(text: string): unknown },
  /** After an interruption the user knows why it failed. */
  stop?: AbortSignal
): Promise<number> {
  try {
    await work()
    return 0
  } catch (error) {
    if (!stop?.aborted) err.write(`Error: ${errorMessage(error)}\n`)
    return 1
  }
}
