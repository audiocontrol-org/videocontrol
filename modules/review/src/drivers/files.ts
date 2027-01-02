/** What a place has to bring where everybody can open the files of a review. */

export interface PublicFiles {
  /** Tells this place from others, in words that a person knows it by. */
  readonly id: string
  /** Where everybody can open them, without a slash at the end. */
  readonly address: string
  /** Sends a file as a whole. */
  put(key: string, path: string, type: string): Promise<void>
  /** The keys that begin like this. */
  list(prefix: string): Promise<readonly string[]>
  delete(key: string): Promise<void>
  /** Asks for a public address, as anybody would. */
  ask(request: Request): Promise<Response>
}

export interface FilesDriver {
  readonly name: string
  /**
   * Checks the settings. Reads the key to the place, in the folder `keys`, only
   * when it is needed.
   */
  connect(settings: unknown, keys: string): PublicFiles
}
