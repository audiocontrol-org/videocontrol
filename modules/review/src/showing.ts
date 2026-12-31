/** What stands for something on the page: a picture, or a scrap. */
import type { WrittenSeen } from '@/seenShape'
import { scrapsOf } from '@/scraps'
import { SCRAPBOOK, type WrittenGroup } from '@/scrapbook'
import type { Question, Round, Scrap, Seen } from '@/view'

/** Throws, with `who` at the beginning, unless there is exactly one of the two. */
export function seenIn(
  { picture, alt, scrap }: WrittenSeen,
  groups: readonly WrittenGroup[],
  who: string
): Seen {
  if (picture !== undefined && alt !== undefined && scrap === undefined)
    return { picture, alt }
  if (scrap === undefined || picture !== undefined || alt !== undefined) {
    throw new Error(
      `${who} needs a "picture" with its "alt", or a "scrap", and not both`
    )
  }
  if (scrapsOf(groups).some(({ id }) => id === scrap)) return { scrap }
  throw new Error(
    `${who} names the scrap "${scrap}", which is not in review/${SCRAPBOOK}`
  )
}

const names = (seen: Seen | undefined, id: string): boolean =>
  seen !== undefined && 'scrap' in seen && seen.scrap === id

/** Why guests see a scrap, apart from what the director says, and its fate. */
export function knownOf(
  id: string,
  rounds: readonly Round[],
  questions: readonly Question[]
): Pick<Scrap, 'seen' | 'fate'> {
  const round = [...rounds]
    .reverse()
    .find(({ items }) =>
      items.some(({ now, before, options }) =>
        [now, before, ...options].some((seen) => names(seen, id))
      )
    )
  const design = questions
    .flatMap(({ designs }) => designs)
    .find((one) => names(one, id))
  return {
    seen: round
      ? { by: 'round', round: round.number }
      : design && { by: 'foundations' },
    fate: design?.fate,
  }
}
