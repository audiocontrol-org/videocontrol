/** What nobody can guess, and what does not tell where it came from. */

const hex = (bytes: Uint8Array): string =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')

/** Something that nobody can guess. */
export const randomKey = (): string =>
  hex(crypto.getRandomValues(new Uint8Array(32)))

export const hashOf = async (
  what: string | Uint8Array<ArrayBuffer>
): Promise<string> =>
  hex(
    new Uint8Array(
      await crypto.subtle.digest(
        'SHA-256',
        typeof what === 'string' ? new TextEncoder().encode(what) : what
      )
    )
  )
