/** Who may read which comments, and which of them wait for an answer. */
import { isInBook } from '@/scraps'
import { isAnswer, isLast, isThumb } from '@/thumbs'
import type {
  About,
  Account,
  Comment,
  Item,
  Press,
  Pressing,
  Review,
  Round,
  Talk,
} from '@/view'

export const LONGEST_TEXT = 4000

/** The version of the video that somebody sees. Null if there is none yet. */
export const versionIn = ({ video }: Pick<Review, 'video'>): string | null =>
  video?.version ?? null

/**
 * What people can say about anything. The page sends thumbs and words. The
 * other kinds are from before there were thumbs.
 */
export const REMARKS = [
  ...(['like', 'dislike', 'taken back'] as const),
  ...(['problem', 'idea', 'question', 'nothing'] as const),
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
    case 'scrap':
      return JSON.stringify(['scrap', about.scrap])
    case 'video':
      return 'video'
  }
}

export const isChoice = ({ kind }: Pick<Comment, 'kind'>): boolean =>
  CHOICES.some((choice) => choice === kind)

/** All but the choices and thumbs that the same person has changed since. */
export const standing = (comments: readonly Comment[]): readonly Comment[] =>
  comments.filter((one) => {
    const isSame = [isChoice, isThumb].find((isOne) => isOne(one))
    // Words still stand
    if (!isSame || one.text !== '') return true
    return isLast(
      one,
      comments,
      (later) => isSame(later) && aboutKey(later.about) === aboutKey(one.about)
    )
  })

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

/** An item that shows how a scene will look, with its round. */
export interface Still {
  round: Round
  item: Item
}

/**
 * The stills of a scene that are not from the video. The newest round that has
 * a picture of the scene has all that stand, so nothing is mixed.
 */
export function stillsOf(
  rounds: readonly Round[],
  scene: string
): readonly Still[] {
  const shown = rounds.map((round) =>
    round.items
      .filter(
        ({ scenes, now, options }) =>
          scenes.includes(scene) && now !== undefined && options.length === 0
      )
      .map((item) => ({ round, item }))
  )
  const newest = shown.filter((stills) => stills.length > 0).at(-1) ?? []
  return newest.filter(({ item }) => item.shot === undefined)
}

/** Whether something is in the archive, and not in the storyboard either. */
export const isOver = (about: About, rounds: readonly Round[]): boolean =>
  about.type === 'item' &&
  roundsInArchive(rounds).some(({ number }) => number === about.round) &&
  !itemOf(rounds, about)?.scenes.some((scene) =>
    stillsOf(rounds, scene).some(
      ({ round, item }) =>
        round.number === about.round && item.id === about.item
    )
  )

/** Whether somebody has answered. A thumb that was taken back is no answer. */
export const hasWritten = (
  comments: readonly Comment[],
  { id }: Account,
  about: About
): boolean =>
  comments.some(
    (one) =>
      one.by.id === id &&
      isAnswer(one) &&
      aboutKey(one.about) === aboutKey(about)
  )

/**
 * What somebody may read. Others' words about something are kept back until
 * they have written about it themselves, so that nobody follows the others.
 * In the archive nobody answers any more.
 */
export function commentsFor(
  me: Account,
  comments: readonly Comment[],
  /** As they see it. */
  { rounds, scrapbook }: Pick<Review, 'rounds' | 'scrapbook'>
): Talk {
  const all = standing(comments).flatMap((one): Comment[] => {
    // Not even that others wrote about something that is not shown to them
    if (
      !me.isDirector &&
      one.by.id !== me.id &&
      !isInBook({ scrapbook }, one.about)
    )
      return []
    if (!one.waits || me.isDirector) return [one]
    // Others do not even learn that there is one
    if (one.by.id !== me.id) return []
    // Its writer does not learn what the screening said
    const is = one.waits.is === 'kept back' ? 'kept back' : 'waiting'
    return [{ ...one, waits: { is, reason: null } }]
  })
  const isShown = ({ about, by }: Comment) =>
    me.isDirector ||
    by.id === me.id ||
    isOver(about, rounds) ||
    hasWritten(all, me, about)
  const hidden = new Map<string, Talk['hidden'][number]>()
  for (const one of all.filter((each) => !isShown(each))) {
    if (!isAnswer(one)) continue
    const key = aboutKey(one.about)
    const names = hidden.get(key)?.names ?? []
    hidden.set(key, {
      about: one.about,
      names: names.includes(one.by.name) ? names : [...names, one.by.name],
    })
  }
  return { comments: all.filter(isShown), hidden: [...hidden.values()] }
}

/** Every item that answers a comment, the oldest first. */
export const answersTo = (
  rounds: readonly Round[],
  id: number
): readonly { round: Round; item: Item }[] =>
  rounds.flatMap((round) =>
    round.items
      .filter(({ answers }) => answers.some((one) => one.id === id))
      .map((item) => ({ round, item }))
  )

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
    (one) => one.kind !== 'nothing' && isAnswer(one) && !answered.has(one.id)
  )

/** Two presses decide the same if this is the same. */
export const subjectOf = (press: Press): string =>
  JSON.stringify(press.type === 'lock' ? press.locks : press.proposal)

/** What became of this decision, if it was made online. */
export const pressingOf = (
  pressed: readonly Pressing[],
  press: Press
): Pressing | undefined =>
  pressed.find((one) => subjectOf(one.press) === subjectOf(press))

/** The option that was pressed online for an item, if one was. */
export const pressedFor = (
  pressed: readonly Pressing[],
  { decision }: Pick<Item, 'decision'>
): Pressing | undefined =>
  decision &&
  // Which one it was does not matter for finding it
  pressingOf(pressed, {
    ...{ type: 'decide', proposal: decision.proposal, option: '' },
  })
