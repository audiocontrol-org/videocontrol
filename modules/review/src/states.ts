/** The states of a stop on the map, and the words for them. */
import type { Stop } from '@videocontrol/project'
import type { Found } from '@/view'

export const WORDS: Record<Stop['state'] | 'here', string> = {
  here: 'we are here',
  locked: 'locked',
  opened: 'open again',
  change: 'has to change',
  examine: 'not looked at yet',
  fits: 'still fits',
  made: 'not locked yet',
  open: 'still to come',
}

/** Its lock was opened, and it was not made anew since. */
export const isOpenAgain = ({ state }: Pick<Stop, 'state'>): boolean =>
  state === 'opened' ||
  state === 'examine' ||
  state === 'fits' ||
  state === 'change'

/** Such as "Verse 1, still fits". */
export const stateText = (
  name: string,
  { state, here }: Pick<Stop, 'state' | 'here'>
): string => `${name}, ${WORDS[here ? 'here' : state]}`

/** Where a stop belongs among all that was found. Undefined if nowhere. */
export function foundFor({ state, here }: Stop): Found | undefined {
  if (state === 'locked' || state === 'open') return undefined
  return here ? 'here' : state
}
