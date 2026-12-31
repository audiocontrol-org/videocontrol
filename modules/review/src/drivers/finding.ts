/** What a check of a driver says. */
import { errorMessage } from '@videocontrol/video-core'
import { isNoAnswer } from '@/patiently'

export interface Finding {
  check: string
  problem: string
  /** Whether it only could not be tried, because nobody answered. */
  isUnsure: boolean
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
    return [
      { check, problem: errorMessage(error), isUnsure: isNoAnswer(error) },
    ]
  }
}

/** Another key than this one, as close to it as can be. */
export const otherThan = (key: string): string =>
  `${key.slice(0, -1)}${key.endsWith('0') ? '1' : '0'}`

export function must(isSo: boolean, otherwise: string): void {
  if (!isSo) throw new Error(otherwise)
}
