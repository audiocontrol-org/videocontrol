/** Who sees what of a scrapbook, here and online. */
import type { About, Account, Review, Scrap } from '@/view'

type Book = Pick<Review, 'scrapbook'>

const PREFIX = 'scrap-'
export const isScrapFile = (id: string): boolean => id.startsWith(PREFIX)
/** The ids of the files of a scrap. No other file of a review has such a one. */
export const scrapFile = (id: string, ending: string): string =>
  `${PREFIX}${id}.${ending}`
export const scrapStill = (id: string, ending: string): string =>
  scrapFile(id, `still.${ending}`)

export const scrapsOf = <One>(
  groups: readonly { scraps: readonly One[] }[]
): readonly One[] => groups.flatMap(({ scraps }) => scraps)

export const findScrap = <One extends { id: string }>(
  groups: readonly { scraps: readonly One[] }[],
  id: string
): One | undefined => scrapsOf(groups).find((scrap) => scrap.id === id)

export const scrapOf = ({ scrapbook }: Book, id: string): Scrap | undefined =>
  findScrap(scrapbook, id)

/** What shows a scrap to guests, so that the director cannot hide it alone. */
export function shownIn({ seen }: Pick<Scrap, 'seen'>): string | undefined {
  if (!seen || seen.by === 'director') return undefined
  return seen.by === 'round' ? `round ${seen.round}` : 'the foundations'
}

export const filesOf = ({ is }: Scrap): readonly string[] => {
  switch (is.type) {
    case 'film':
      return [is.file, is.still]
    case 'picture':
    case 'sound':
      return [is.file]
    case 'note':
    case 'missing':
      return []
  }
}

/** Whether a scrapbook has what a comment is about, if that is a scrap. */
export const isInBook = (book: Book, about: About): boolean =>
  about.type !== 'scrap' || scrapOf(book, about.scrap) !== undefined

/** What guests may see of a review. They do not learn that there is more. */
function forGuests(review: Review): Review {
  const scrapbook = review.scrapbook
    .map((group) => ({
      ...group,
      scraps: group.scraps.filter(
        ({ seen, is }) => seen !== undefined && is.type !== 'missing'
      ),
    }))
    .filter(({ scraps }) => scraps.length > 0)
  return {
    ...{ ...review, scrapbook },
    rounds: review.rounds.map((round) => ({
      ...round,
      items: round.items.map((item) => ({
        ...item,
        answers: item.answers.filter(({ about }) =>
          isInBook({ scrapbook }, about)
        ),
      })),
    })),
  }
}

export const reviewFor = (
  { isDirector }: Pick<Account, 'isDirector'>,
  review: Review
): Review => (isDirector ? review : forGuests(review))

/** Whether a file can be given out with a review as somebody sees it. */
const goesWith = (review: Review): ((id: string) => boolean) => {
  const shown = new Set(scrapsOf(review.scrapbook).flatMap(filesOf))
  return (id) => !isScrapFile(id) || shown.has(id)
}

/** The same. It reads the review only if that is needed to know. */
export async function maySeeFile(
  me: Account,
  id: string,
  read: () => Promise<Review | undefined>
): Promise<boolean> {
  if (me.isDirector || !isScrapFile(id)) return true
  const review = await read()
  return review !== undefined && goesWith(reviewFor(me, review))(id)
}

/**
 * What of a review leaves this computer: only what guests may see. Throws if
 * something of that is not there.
 */
export function toSend({
  review,
  files,
}: {
  review: Review
  files: ReadonlyMap<string, string>
}): { review: Review; files: ReadonlyMap<string, string> } {
  for (const scrap of scrapsOf(review.scrapbook)) {
    const { name, is } = scrap
    const where = shownIn(scrap)
    // One that only the director shows is left out, and nobody misses it
    if (is.type !== 'missing' || where === undefined) continue
    throw new Error(
      `Guests see "${name}" in ${where}, and its file is not on this computer: ${is.path}. Put it there, or take it out of there`
    )
  }
  const shown = forGuests(review)
  const goes = goesWith(shown)
  return {
    review: shown,
    files: new Map([...files].filter(([id]) => goes(id))),
  }
}
