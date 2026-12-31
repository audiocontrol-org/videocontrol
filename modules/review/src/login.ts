/** What a login service does for the gate. */

/** What it vouches for. */
export interface Proven {
  /** Who vouches. An id counts only together with it. */
  issuer: string
  /** Never changes, unlike the address. */
  id: string
  email: string
  emailVerified: boolean
}

/** One way to log in, such as Google. */
export interface Way {
  name: string
  /** Where it begins. */
  address: string
}

export interface LoginService {
  readonly ways: readonly Way[]
  /**
   * The addresses on this site that logging in needs, exactly as they are
   * written. The gate lets nobody else's request through to the service, so
   * that nobody can use what it offers besides, such as passwords.
   */
  readonly paths: readonly string[]
  /** Answers a request to one of them. */
  answer(request: Request): Promise<Response>
  /** Where the service puts its proof in the address, after the "#". */
  readonly proofIn: string
  /** Undefined if the proof is wrong, too old or for another site. */
  prove(proof: string): Promise<Proven | undefined>
}
