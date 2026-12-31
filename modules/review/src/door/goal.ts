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

/**
 * For a page that somebody sees who was in already, and has logged in once more
 * in another window. Whether it leaves for where they wanted to go.
 */
export function goesOnToGoal(): boolean {
  if (!takeFromAddress()) return false
  location.reload()
  return true
}

/** Shared by all windows, because a login may come back in another one. */
const BEGUN = 'login begun'
/** In milliseconds. Longer than anybody needs to log in. */
const LASTS = 15 * 60 * 1000

export const rememberBegun = (): void =>
  localStorage.setItem(BEGUN, String(Date.now()))

/**
 * Whether a login was begun in this browser. Otherwise somebody could send a
 * link with their own proof in it, and whoever opens it would write as them.
 */
export function takeBegun(): boolean {
  const begun = Number(localStorage.getItem(BEGUN) ?? 0)
  localStorage.removeItem(BEGUN)
  return Date.now() - begun < LASTS
}
