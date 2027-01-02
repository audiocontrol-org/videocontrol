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

/** What else shows a scrap, so that the director cannot keep it. */
export const shownIn = ({
  namedIn,
}: Pick<Scrap, 'namedIn'>): string | undefined =>
  namedIn &&
  (namedIn.by === 'round' ? `round ${namedIn.round}` : 'the foundations')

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

/** What is known of some files, by their ids. */
export const onlyThose = <Value>(
  all: Readonly<Record<string, Value>>,
  goes: (id: string) => boolean
): Record<string, Value> =>
  Object.fromEntries(Object.entries(all).filter(([id]) => goes(id)))

/** Whether a scrapbook has what a comment is about, if that is a scrap. */
export const isInBook = (book: Book, about: About): boolean =>
  about.type !== 'scrap' || scrapOf(book, about.scrap) !== undefined

/** What others may see of a review. They do not learn that there is more. */
function forOthers(review: Review): Review {
  const scrapbook = review.scrapbook
    .map((group) => ({
      ...group,
      scraps: group.scraps.filter(
        ({ isKept, is }) => !isKept && is.type !== 'missing'
      ),
    }))
    .filter(({ scraps }) => scraps.length > 0)
  const { addresses } = review
  return {
    ...{ ...review, scrapbook, keptBack: 0 },
    ...(addresses && {
      addresses: onlyThose(addresses, goesWith({ scrapbook })),
    }),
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
): Review => (isDirector ? review : forOthers(review))

/** Whether a file can be given out with a review as somebody sees it. */
const goesWith = ({ scrapbook }: Book): ((id: string) => boolean) => {
  const shown = new Set(scrapsOf(scrapbook).flatMap(filesOf))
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

/** What leaves this computer. */
export interface Sending {
  review: Review
  files: ReadonlyMap<string, string>
  /** The names of scraps that others would see if their files were here. */
  missing: readonly string[]
}

/**
 * What of a review leaves this computer: only what others may see. Throws if a
 * round or a design shows something that is not there.
 */
export function toSend({
  review,
  files,
}: Pick<Sending, 'review' | 'files'>): Sending {
  const all = scrapsOf(review.scrapbook)
  const missing = []
  for (const scrap of all) {
    const { name, is, isKept } = scrap
    if (is.type !== 'missing' || isKept) continue
    const where = shownIn(scrap)
    if (where !== undefined) {
      throw new Error(
        `"${name}" is in ${where}, and its file is not on this computer: ${is.path}. Put it there, or take it out of there`
      )
    }
    missing.push(name)
  }
  const sent = forOthers(review)
  const goes = goesWith(sent)
  return {
    review: { ...sent, keptBack: all.filter(({ isKept }) => isKept).length },
    files: new Map([...files].filter(([id]) => goes(id))),
    missing,
  }
}
