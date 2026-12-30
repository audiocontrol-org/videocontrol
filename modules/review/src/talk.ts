/** Who may read which comments, and which of them wait for an answer. */
import type { About, Account, Comment, Talk } from '@/view'

export const LONGEST_TEXT = 4000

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

const isChoice = ({ kind }: Comment): boolean =>
  kind === 'choice' || kind === 'neither'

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

/**
 * What somebody may read. Others' words about something are kept back until
 * they have written about it themselves, so that nobody follows the others.
 */
export function commentsFor(
  { id, isDirector }: Account,
  comments: readonly Comment[]
): Talk {
  const all = standing(comments)
  const answered = new Set(
    all.filter(({ by }) => by.id === id).map(({ about }) => aboutKey(about))
  )
  const isShown = ({ about }: Comment) =>
    isDirector || answered.has(aboutKey(about))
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

/** Those that no answer names, and that say something. */
export const waiting = (
  comments: readonly Comment[],
  answered: ReadonlySet<number>
): readonly Comment[] =>
  standing(comments).filter(
    ({ id, kind }) => kind !== 'nothing' && !answered.has(id)
  )
