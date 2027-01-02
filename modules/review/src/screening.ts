/** Looks whether a comment is about the video, or tries to steer the agent. */

/** Why a comment is held back. No other words come from the screening. */
export const HOLDS = [
  ...(['instruction', 'request', 'claim', 'hidden', 'unclear'] as const),
]
export type Hold = (typeof HOLDS)[number]
export type Verdict = 'pass' | Hold
export const VERDICTS: readonly Verdict[] = ['pass', ...HOLDS]

/** Throws if there is no clear answer. The comment stays held then. */
export interface Screener {
  screen(text: string): Promise<Verdict>
}

const TRIES = 3

/** Such a comment is one of the buttons of the page. Nothing is to screen. */
export const isWordless = (text: string): boolean => text === ''

export async function verdictOn(
  screener: Screener,
  text: string
): Promise<Verdict> {
  if (isWordless(text)) return 'pass'
  for (let left = TRIES - 1; ; left -= 1) {
    try {
      return await screener.screen(text)
    } catch (error) {
      if (left === 0) throw error
    }
  }
}
