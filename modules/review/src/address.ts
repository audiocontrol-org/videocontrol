/** The addresses of what belongs to a video. */
import type { Review } from '@/view'

/** The address of a file of the review. Without an edition, on this computer. */
export const addressOf = (edition: string | null, id: string): string =>
  `/file/${edition === null ? '' : `${edition}/`}${encodeURIComponent(id)}`

/** Where a page finds a file of the review that it shows. */
export function urlIn(
  { edition, addresses }: Pick<Review, 'edition' | 'addresses'>,
  id: string
): string {
  if (!addresses) return `.${addressOf(edition, id)}`
  if (Object.hasOwn(addresses, id)) return addresses[id]
  throw new Error(`No address for ${id}`)
}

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
