/** Where somebody wanted to go before they were asked to log in. */

const GOAL = 'goal'

/** Keeps the address of this page while somebody is away to log in. */
export const rememberGoal = (): void =>
  sessionStorage.setItem(GOAL, `${location.pathname}${location.hash}`)

/**
 * Takes what a login service has put into the address, and puts the goal back
 * there. Whoever got an address with a proof in it could use the proof.
 * Undefined if there is nothing: the parts of a page have no "=" in their names.
 */
export function takeFromAddress(): URLSearchParams | undefined {
  const { hash } = location
  if (!hash.includes('=')) return undefined
  history.replaceState(null, '', sessionStorage.getItem(GOAL) ?? '/')
  return new URLSearchParams(hash.slice(1))
}
