import { useState } from 'react'
import { clock } from '@/film/clock'
import type { Moments } from '@/pages/responding'
import { placeOfItem } from '@/pages/places'
import { Picture, unfoldFor } from '@/pages/parts'
import { useTalking, writerOf } from '@/pages/talking'
import { labelOf } from '@/pages/words'
import { answersTo } from '@/talk'
import type { Account, Comment, Item, Round } from '@/view'

/** The time that words are about. It leads there in the video that it is from. */
function Moment({
  comment: { moment, version },
  moments,
}: {
  comment: Comment
  moments: Moments | undefined
}): JSX.Element | null {
  if (moment === undefined) return null
  const time = clock(moment)
  if (moments?.version !== version) return <span className="time">{time} </span>
  return (
    <>
      <button
        type="button"
        className="moment time"
        aria-label={`Go to ${time}`}
        onClick={() => moments.goTo(moment)}
      >
        {time}
      </button>{' '}
    </>
  )
}

/** What somebody said, or which thumb they gave. */
export function Said({
  comment,
  me,
  moments,
}: {
  comment: Comment
  me: Account
  moments?: Moments
}): JSX.Element {
  const { text, waits, by } = comment
  const label = labelOf(comment)
  return (
    <div className="text said">
      <b>{writerOf(comment, me)}</b>{' '}
      <Moment comment={comment} moments={moments} />
      {label}
      {label !== '' && text !== '' && <br />}
      {text}
      {waits && by.id === me.id && !me.isDirector && (
        <>
          <br />
          <span className="small">
            {waits.is === 'kept back'
              ? 'Only you and the director see this'
              : 'Others see this once it has been checked'}
          </span>
        </>
      )}
    </div>
  )
}

/** The item of a round that answers a comment. */
function AnswerOf({ round, item }: { round: Round; item: Item }): JSX.Element {
  const { href, picture, name } = placeOfItem(useTalking(), {
    ...{ type: 'item', round: round.number, item: item.id },
  })
  return (
    <div className="answer">
      {picture !== undefined && <Picture id={picture} alt="" loading="lazy" />}
      <div>
        <p className="answer-says">
          <b>The agent</b> {item.says}
        </p>
        <a href={href} onClick={() => unfoldFor(href)}>
          {name}
        </a>
      </div>
    </div>
  )
}

/** So many are there before somebody wants all of them. */
const AT_FIRST = 2

/** What was said about one thing, and what became of it. */
export function Comments({
  words,
  moments,
}: {
  /** The newest first. */
  words: readonly Comment[]
  moments: Moments | undefined
}): JSX.Element | null {
  const { me, rounds } = useTalking()
  const [showsAll, setShowsAll] = useState(false)
  if (words.length === 0) return null
  return (
    <div className="comments">
      <ul>
        {words.slice(0, showsAll ? undefined : AT_FIRST).map((comment) => (
          <li key={comment.id}>
            <Said comment={comment} me={me} moments={moments} />
            {answersTo(rounds, comment.id).map(({ round, item }) => (
              <AnswerOf
                key={`${round.number} ${item.id}`}
                round={round}
                item={item}
              />
            ))}
          </li>
        ))}
      </ul>
      {words.length > AT_FIRST && (
        <button
          type="button"
          className="jump"
          onClick={() => setShowsAll(!showsAll)}
        >
          {showsAll
            ? 'Show fewer comments'
            : `View all ${words.length} comments`}
        </button>
      )}
    </div>
  )
}
