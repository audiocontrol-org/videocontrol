/** Thumbs up and down, and the words beside them. */
import type { Comment, Kind } from '@/view'

export const THUMBS = [...(['like', 'dislike'] as const)]
export type Thumb = (typeof THUMBS)[number]

/** Whether it gives a thumb, or takes one back. */
export const isThumb = ({ kind }: { kind: Kind }): boolean =>
  kind === 'taken back' || THUMBS.some((thumb) => thumb === kind)

/** A thumb that was taken back is none. */
export const isAnswer = ({ kind }: { kind: Kind }): boolean =>
  kind !== 'taken back'

/** For sorting, with the newest first. */
export const byNewest = (one: Comment, other: Comment): number =>
  other.at.localeCompare(one.at) || other.id - one.id
export const newestFirst = (comments: readonly Comment[]): readonly Comment[] =>
  [...comments].sort(byNewest)

/** Whether the same person has said nothing later that replaces it. */
export const isLast = (
  one: Comment,
  comments: readonly Comment[],
  replaces: (later: Comment) => boolean
): boolean =>
  !comments.some(
    (later) =>
      byNewest(later, one) < 0 && later.by.id === one.by.id && replaces(later)
  )

/** Who gave which thumb to one thing. The last one of each person counts. */
export function thumbsOf(
  comments: readonly Comment[]
): Readonly<Record<Thumb, readonly Comment['by'][]>> {
  const last = newestFirst(comments)
    .filter((one) => isThumb(one) && isLast(one, comments, isThumb))
    .reverse()
  const gave = (thumb: Thumb) =>
    last.filter(({ kind }) => kind === thumb).map(({ by }) => by)
  return { like: gave('like'), dislike: gave('dislike') }
}

/** Kinds from before there were thumbs, which say something by themselves. */
const SAYING: readonly Kind[] = ['problem', 'idea', 'question', 'nothing']

/** What was said about one thing, the newest first. */
export const wordsOf = (comments: readonly Comment[]): readonly Comment[] =>
  newestFirst(comments).filter(
    ({ kind, text }) => text !== '' || SAYING.includes(kind)
  )
