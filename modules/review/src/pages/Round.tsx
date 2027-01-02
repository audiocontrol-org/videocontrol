import { useState } from 'react'
import { SeenThing } from '@/pages/Thing'
import { Talk } from '@/pages/Respond'
import { useResponding } from '@/pages/responding'
import { Thumbs } from '@/pages/Thumbs'
import { Options } from '@/pages/Options'
import { aboutItem, itemId, roundId } from '@/pages/places'
import { useTalking, writerOf } from '@/pages/talking'
import { clock } from '@/film/clock'
import { scenesOf, shotsOf } from '@/scenes'
import { dayText, listText, saidText } from '@/pages/words'
import { hasWritten } from '@/talk'
import type { Account, Comment, Item, Review, Round, Shot } from '@/view'

/** Such as "Verse 1 and Chorus 1". */
const scenesText = (scenes: readonly string[]): string =>
  scenes.length === 0 ? 'The whole video' : listText(scenes)

/** A small copy of the bar below the video, with the scenes of some items. */
export function Scenes({
  review,
  items,
}: {
  review: Review
  items: readonly Item[]
}): JSX.Element {
  const all = scenesOf(review)
  const isWhole = items.some(({ scenes }) => scenes.length === 0)
  const about = all.filter(({ name }) =>
    items.some(({ scenes }) => scenes.includes(name))
  )
  const names = scenesText(about.map(({ name }) => name))
  return (
    <div className="about-scenes small">
      <div aria-hidden="true">
        {all.map((scene) => (
          <i
            key={scene.name}
            className={about.includes(scene) ? 'dark' : ''}
            style={{ flex: `${scene.to - scene.from} 1 0` }}
          />
        ))}
      </div>
      {isWhole && about.length > 0 ? `${names}, and the whole video` : names}
    </div>
  )
}

interface Doing {
  review: Review
  round: Round
  /** Undefined where there is no video on the page. */
  watch?(shot: Shot): void
}

/** The picture, as it is and as it was, and the way to the video. */
function Pictures({
  review,
  item: { now, before, shot: name },
  ringed,
  watch,
}: Pick<Doing, 'review' | 'watch'> & {
  item: Item
  ringed: boolean
}): JSX.Element | null {
  const [showsBefore, setShowsBefore] = useState(false)
  const shown = showsBefore ? before : now
  const shot = shotsOf(review).find((one) => one.name === name)
  if (!shown) return null
  return (
    <div className="stack">
      <SeenThing seen={shown} isChosen={ringed} />
      <div className="controls">
        {before && (
          <div role="group" aria-label="Compare" className="toggle">
            {[true, false].map((isBefore) => (
              <button
                key={String(isBefore)}
                type="button"
                className="solid"
                aria-pressed={isBefore === showsBefore}
                onClick={() => setShowsBefore(isBefore)}
              >
                {isBefore ? 'Before' : 'Now'}
              </button>
            ))}
          </div>
        )}
        {shot && watch && (
          <button type="button" className="jump" onClick={() => watch(shot)}>
            Watch from {clock(shot.from)}
          </button>
        )}
      </div>
    </div>
  )
}

/** A comment that an item answers. */
const Quote = ({
  comment,
  me,
}: {
  comment: Comment
  me: Account
}): JSX.Element => (
  <blockquote>
    “{comment.text === '' ? saidText(comment) : comment.text}”
    <br />
    <span className="small">
      {writerOf(comment, me)}
      {comment.about.type === 'item' && `, in round ${comment.about.round}`}
    </span>
  </blockquote>
)

export function ItemPart({
  item,
  round,
  isOver = false,
  ...doing
}: Doing & {
  item: Item
  /** Whether nobody answers here any more. */
  isOver?: boolean
}): JSX.Element {
  const talking = useTalking()
  const about = aboutItem(round, item)
  const responding = useResponding(about, item.name, { isOver })
  const hasPicture = item.now !== undefined
  const thumbs = item.options.length === 0 && <Thumbs responding={responding} />
  return (
    <article
      id={itemId(round, item)}
      tabIndex={-1}
      className={`stop item ${hasPicture ? 'item-pictured' : ''}`}
    >
      {hasPicture && (
        <Pictures
          item={item}
          ringed={
            !isOver &&
            item.options.length === 0 &&
            hasWritten(talking.comments, talking.me, about)
          }
          {...doing}
        />
      )}
      {hasPicture && thumbs}
      <div className="stack item-text">
        <div>
          <div className="small">{scenesText(item.scenes)}</div>
          <h3>{item.name}</h3>
        </div>
        {item.answers.map((comment) => (
          <Quote key={comment.id} comment={comment} me={talking.me} />
        ))}
        <p className="text">{item.says}</p>
        {item.shot !== undefined && !hasPicture && (
          <p className="small">
            The video that is shown here does not have this shot.
          </p>
        )}
        {item.asks !== undefined && (
          <p className="text">
            <b>{item.asks}</b>
          </p>
        )}
        {item.options.length > 0 && (
          <Options item={item} about={about} isOver={isOver} />
        )}
        {!hasPicture && thumbs}
      </div>
      <Talk responding={responding} />
    </article>
  )
}

const Items = ({ round, ...doing }: Doing): JSX.Element => (
  <div className="items">
    {round.items.map((item) => (
      <ItemPart key={item.id} item={item} round={round} {...doing} />
    ))}
  </div>
)

export const RoundPart = (doing: Doing): JSX.Element => {
  const { review, round } = doing
  return (
    <section id={roundId(round)} className="stop part" tabIndex={-1}>
      <div className="stack">
        <h2>{round.title}</h2>
        <p className="lead">
          Round {round.number}, from {dayText(round.at)}. {round.says}
        </p>
        <Scenes review={review} items={round.items} />
      </div>
      <Items {...doing} />
    </section>
  )
}

/** A round that a newer one has followed. It stays closed until it is wanted. */
export const EarlierRound = (doing: Doing): JSX.Element => {
  const { review, round } = doing
  return (
    <section id={roundId(round)} className="stop part" tabIndex={-1}>
      <h2>Round {round.number}</h2>
      <Scenes review={review} items={round.items} />
      <details>
        <summary>
          {round.title}
          <span className="small">{dayText(round.at)}</span>
        </summary>
        <p className="text">{round.says}</p>
        <Items {...doing} />
      </details>
    </section>
  )
}
