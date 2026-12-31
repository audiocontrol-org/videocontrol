/** What the gate knows about whoever looks at a page of the door. */

export interface Ways {
  ways: readonly { name: string; address: string }[]
  /** Where the login service puts its proof in the address. */
  proofIn: string
  /** The email address of whoever is logged in already. */
  as?: string
}

/** Undefined if nobody can log in at the moment. */
export async function askForWays(): Promise<Ways | undefined> {
  const answer = await fetch('/ways.json')
  return answer.ok ? answer.json() : undefined
}

/** Ends the login of this browser. */
export async function endLogin(): Promise<void> {
  const answer = await fetch('/logout', { method: 'POST' })
  if (!answer.ok) throw new Error(await answer.text())
}

/** The same, and shows the first page. */
export async function logOut(): Promise<void> {
  await endLogin()
  location.assign('/')
}
