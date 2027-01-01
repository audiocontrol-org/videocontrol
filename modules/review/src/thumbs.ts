/** Thumbs up and down, and the words beside them. */
import type { Comment, Kind } from '@/view'

const THUMBS = [...(['like', 'dislike'] as const)]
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

/** Who gave which thumb to one thing. The last one of each person counts. */
export function thumbsOf(
  comments: readonly Comment[]
): Readonly<Record<Thumb, readonly Comment['by'][]>> {
  const last = new Map<string, Comment>()
  for (const one of newestFirst(comments).filter(isThumb).reverse())
    last.set(one.by.id, one)
  const gave = (thumb: Thumb) =>
    [...last.values()].filter(({ kind }) => kind === thumb).map(({ by }) => by)
  return { like: gave('like'), dislike: gave('dislike') }
}

/** Kinds from before there were thumbs, which say something by themselves. */
const SAYING: readonly Kind[] = ['problem', 'idea', 'question']

/** What was said about one thing, the newest first. */
export const wordsOf = (comments: readonly Comment[]): readonly Comment[] =>
  newestFirst(comments).filter(
    ({ kind, text }) => text !== '' || SAYING.includes(kind)
  )
