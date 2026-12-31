/** What a check of a driver says. */
import { errorMessage } from '@videocontrol/video-core'

export interface Finding {
  check: string
  problem: string
}

/** Runs one check, and says what it found instead of throwing it. */
export async function findingsOf(
  check: string,
  run: () => Promise<void>
): Promise<readonly Finding[]> {
  try {
    await run()
    return []
  } catch (error) {
    return [{ check, problem: errorMessage(error) }]
  }
}

export function must(isSo: boolean, otherwise: string): void {
  if (!isSo) throw new Error(otherwise)
}
