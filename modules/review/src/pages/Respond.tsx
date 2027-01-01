/** How people answer, the same for everything that they can answer. */
import type { ReactNode } from 'react'
import { CommentLine } from '@/pages/CommentLine'
import { Comments } from '@/pages/Comments'
import type { Place } from '@/pages/places'
import {
  useResponding,
  type Moments,
  type Responding,
} from '@/pages/responding'
import { useTalking } from '@/pages/talking'
import { Thumbs } from '@/pages/Thumbs'
import { Viewable } from '@/pages/Viewable'
import { someText } from '@/pages/words'
import { wordsOf } from '@/thumbs'
import type { About } from '@/view'

function openText(href: string): string {
  if (href.startsWith('scrapbook')) return 'Open in the scrapbook'
  return href.startsWith('archive')
    ? 'Open in the archive'
    : 'Open on the review page'
}

/** Something beside its picture, with the way to where it is. */
export const PlaceRow = ({
  place: { name, href, picture },
  children,
}: {
  place: Place
  children: ReactNode
}): JSX.Element => (
  <div className="came">
    {picture === undefined ? <span /> : <Viewable id={picture} alt={name} />}
    {children}
    <div>
      {name}
      <br />
      <a href={href}>{openText(href)}</a>
    </div>
  </div>
)

/** The line, and below it what was said. */
export function Talk({
  responding,
  onWriting,
}: {
  responding: Responding
  onWriting?(writing: boolean): void
}): JSX.Element | null {
  const { title, mayWrite, comments, hidden, isOpen } = responding
  const { me } = useTalking()
  const words = wordsOf(comments)
  if (!mayWrite && words.length + hidden.length === 0) return null
  return (
    <div className="stack talk">
      {mayWrite &&
        (isOpen ? (
          <CommentLine responding={responding} onWriting={onWriting} />
        ) : (
          <button
            type="button"
            className="jump"
            aria-label={`Add a comment: ${title}`}
            onClick={responding.write}
          >
            Add a comment
          </button>
        ))}
      {hidden.length > 0 && (
        <p className="small">
          {someText(hidden)} {hidden.length === 1 ? 'has' : 'have'} answered.
          {me.mayWrite && ' You see it after your own answer.'}
        </p>
      )}
      <Comments words={words} moments={responding.moments} />
    </div>
  )
}

export function Respond({
  about,
  title,
  isOpen = false,
  moments,
  onWriting,
}: {
  about: About
  title: string
  /** Whether the line is there from the beginning. */
  isOpen?: boolean
  moments?: Moments
  onWriting?(writing: boolean): void
}): JSX.Element {
  const responding = useResponding(about, title, { isOpen, moments })
  return (
    <div className="stack respond">
      <Thumbs responding={responding} />
      <Talk responding={responding} onWriting={onWriting} />
    </div>
  )
}
