import { useState } from 'react'
import type { Responding } from '@/pages/responding'
import { useTalking, writerOf } from '@/pages/talking'
import { KINDS, listText, MOST_NAMES, someText } from '@/pages/words'
import { THUMBS } from '@/thumbs'
import type { Comment } from '@/view'

/** Who gave a thumb or chose a picture. A tap shows all, if there are many. */
export function Names({
  people,
}: {
  people: readonly Comment['by'][]
}): JSX.Element | null {
  const { me } = useTalking()
  const [showsAll, setShowsAll] = useState(false)
  const isMe = ({ id }: Comment['by']) => id === me.id
  const names = [
    ...people.filter(isMe),
    ...people.filter((one) => !isMe(one)),
  ].map((by) => writerOf({ by }, me))
  if (names.length === 0) return null
  if (names.length <= MOST_NAMES)
    return <span className="names">{listText(names)}</span>
  return (
    <>
      <button
        type="button"
        className="names"
        aria-expanded={showsAll}
        onClick={() => setShowsAll(!showsAll)}
      >
        {someText(names)}
      </button>
      {showsAll && <p className="names-all small">{listText(names)}</p>}
    </>
  )
}

const Hand = ({ isDown }: { isDown: boolean }): JSX.Element => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24">
    <path
      d="M7.5 10.5 11.6 2.6c1.6 0 2.9 1.3 2.9 2.9v4h4.9a2 2 0 0 1 2 2.3l-1.2 7.4a2 2 0 0 1-2 1.7H7.5zM7.5 10.5H3v10.4h4.5z"
      transform={isDown ? 'rotate(180 12 12)' : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
)

export function Thumbs({
  responding,
}: {
  responding: Responding
}): JSX.Element | null {
  const { title, people, thumb, press, sending, problem, mayWrite } = responding
  const isEmpty = THUMBS.every((kind) => people[kind].length === 0)
  if (!mayWrite && isEmpty) return null
  return (
    <div className="stack close">
      <div className="thumbs">
        {THUMBS.map((kind) => (
          <div key={kind}>
            <button
              type="button"
              className="solid thumb"
              aria-label={`${KINDS[kind]}: ${title}`}
              aria-pressed={kind === thumb}
              disabled={!mayWrite}
              // Disabled, it would lose the focus
              aria-disabled={sending}
              onClick={() => press(kind)}
            >
              <Hand isDown={kind === 'dislike'} />
            </button>
            <Names people={people[kind]} />
          </div>
        ))}
      </div>
      {problem !== undefined && <p role="alert">{problem}</p>}
    </div>
  )
}
