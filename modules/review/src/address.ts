/** The addresses of what belongs to a video. */

/** The address of a file of the review. Without an edition, on this computer. */
export const addressOf = (edition: string | null, id: string): string =>
  `/file/${edition === null ? '' : `${edition}/`}${encodeURIComponent(id)}`

/**
 * Takes an address into the name of a video and what comes after it, which is
 * empty if nothing does. It reads the address as it was sent, so that each video
 * has only one name.
 */
export function splitPath(
  pathname: string
): { name: string; rest: string } | undefined {
  const [, name, rest] = /^\/([^/]+)(\/.*)?$/.exec(pathname) ?? []
  return name === undefined ? undefined : { name, rest: rest ?? '' }
}
