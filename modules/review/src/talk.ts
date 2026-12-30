/** Who may read which comments, and which of them wait for an answer. */
import type { About, Account, Comment, Item, Round, Talk } from '@/view'

export const LONGEST_TEXT = 4000

/** What people can say about anything, in the order of the form. */
export const REMARKS = [
  ...(['like', 'problem', 'idea', 'question', 'nothing'] as const),
]
/** What they can say where there are options: one of them, or none. */
export const CHOICES = [...(['choice', 'neither'] as const)]

/** Two are about the same if this is the same. */
export const aboutKey = (about: About): string => {
  switch (about.type) {
    case 'item':
      return JSON.stringify(['item', about.round, about.item])
    case 'shot':
      return JSON.stringify(['shot', about.shot])
    case 'scene':
      return JSON.stringify(['scene', about.scene])
    case 'video':
      return 'video'
  }
}

export const isChoice = ({ kind }: Pick<Comment, 'kind'>): boolean =>
  CHOICES.some((choice) => choice === kind)

/** All but the choices that the same person has changed since. */
export const standing = (comments: readonly Comment[]): readonly Comment[] =>
  comments.filter(
    (one) =>
      !isChoice(one) ||
      !comments.some(
        (later) =>
          later.id > one.id &&
          isChoice(later) &&
          later.by.id === one.by.id &&
          aboutKey(later.about) === aboutKey(one.about)
      )
  )

/** So many of the newest rounds are always on the page. */
const ON_THE_PAGE = 2

/** Whether an item still waits for the director. */
export const isUndecided = ({ decision }: Item): boolean =>
  decision?.opens !== undefined

/** The newest first. What still waits for a decision stays on the page. */
export const roundsInArchive = (rounds: readonly Round[]): readonly Round[] =>
  rounds
    .slice(0, -ON_THE_PAGE)
    .filter(({ items }) => !items.some(isUndecided))
    .reverse()
export const roundsOnPage = (rounds: readonly Round[]): readonly Round[] => {
  const archived = roundsInArchive(rounds)
  return rounds.filter((round) => !archived.includes(round)).reverse()
}

/** The item that a comment is about, if there is one. */
export const itemOf = (
  rounds: readonly Round[],
  about: Extract<About, { type: 'item' }>
): Item | undefined =>
  rounds
    .find(({ number }) => number === about.round)
    ?.items.find(({ id }) => id === about.item)

/** Whether something belongs to a round in the archive. */
export const isOver = (about: About, rounds: readonly Round[]): boolean =>
  about.type === 'item' &&
  roundsInArchive(rounds).some(({ number }) => number === about.round)

/** Whether somebody has written about it. */
export const hasWritten = (
  comments: readonly Comment[],
  { id }: Account,
  about: About
): boolean =>
  comments.some(
    (one) => one.by.id === id && aboutKey(one.about) === aboutKey(about)
  )

/**
 * What somebody may read. Others' words about something are kept back until
 * they have written about it themselves, so that nobody follows the others.
 * In the archive nobody answers any more.
 */
export function commentsFor(
  me: Account,
  comments: readonly Comment[],
  rounds: readonly Round[]
): Talk {
  const all = standing(comments)
  const isShown = ({ about }: Comment) =>
    me.isDirector || isOver(about, rounds) || hasWritten(all, me, about)
  const hidden = new Map<string, Talk['hidden'][number]>()
  for (const one of all.filter((comment) => !isShown(comment))) {
    const key = aboutKey(one.about)
    const names = hidden.get(key)?.names ?? []
    hidden.set(key, {
      about: one.about,
      names: names.includes(one.by.name) ? names : [...names, one.by.name],
    })
  }
  return { comments: all.filter(isShown), hidden: [...hidden.values()] }
}

/** The numbers of the comments that a round answers. */
export const answeredIn = (rounds: readonly Round[]): ReadonlySet<number> =>
  new Set(
    rounds.flatMap(({ items }) =>
      items.flatMap(({ answers }) => answers.map(({ id }) => id))
    )
  )

/** Those that no answer names, and that say something. */
export const waiting = (
  comments: readonly Comment[],
  answered: ReadonlySet<number>
): readonly Comment[] =>
  standing(comments).filter(
    ({ id, kind }) => kind !== 'nothing' && !answered.has(id)
  )
