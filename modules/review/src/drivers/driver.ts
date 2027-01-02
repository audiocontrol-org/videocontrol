/** What a driver has to bring, so that a review can be online with it. */
import type { RemoteStore } from '@/storeOver'

export interface OnlinePlace {
  /** Where people open the review, without a slash at the end. */
  readonly address: string
  /** The id of the gate that `install` would put there. Changes with it. */
  readonly gate: string
  readonly store: RemoteStore
  /** Addresses of the login service that nobody may use through the site. */
  readonly closed: readonly string[]
  /** Whether nothing answers there yet, so that nothing can be lost. */
  isEmpty(): Promise<boolean>
  /** Puts the gate there. It lets nobody in until the store names it. */
  install(): Promise<void>
  /** Where earlier gates still answer. */
  earlier(): Promise<readonly string[]>
  /** What is still to be done before people can log in. Empty if nothing. */
  missingForLogin(): Promise<readonly string[]>
  ask(request: Request): Promise<Response>
}

export interface ReviewDriver {
  readonly name: string
  /**
   * Checks the settings, and that the service can be used. Changes nothing.
   * `keyOf` gives the key that the gate has to know, by the name of the site.
   * `files` is the address that pages load files of reviews from, if the gate
   * does not have them.
   */
  connect(
    settings: unknown,
    keyOf: (site: string) => Promise<string>,
    files?: string
  ): Promise<OnlinePlace>
}
