import { useState } from 'react'
import { fileUrl, Ring } from '@/pages/parts'
import { Respond } from '@/pages/Respond'
import {
  choiceOf,
  talkAbout,
  useSending,
  useTalking,
  writerOf,
} from '@/pages/talking'
import { clock } from '@/pages/times'
import { scenesOf, shotsOf } from '@/scenes'
import { dayText, listText, saidText } from '@/pages/words'
import { hasWritten } from '@/talk'
import type { About, Account, Comment, Item, Review, Round, Shot } from '@/view'

export const roundId = ({ number }: Round): string => `round-${number}`
export const itemId = (round: Round, { id }: Item): string =>
  `${roundId(round)}-${id}`
export const aboutItem = ({ number }: Round, { id }: Item): About => ({
  ...{ type: 'item', round: number, item: id },
})

/** Such as "Verse 1 and Chorus 1". */
const scenesText = (scenes: readonly string[]): string =>
  scenes.length === 0 ? 'The whole video' : listText(scenes)

/** A small copy of the bar below the video, with the scenes of a round. */
function Scenes({
  review,
  round,
}: {
  review: Review
  round: Round
}): JSX.Element {
  const all = scenesOf(review)
  const isWhole = round.items.some(({ scenes }) => scenes.length === 0)
  const about = all.filter(({ name }) =>
    round.items.some(({ scenes }) => scenes.includes(name))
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
  watch(shot: Shot): void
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
      <div className={ringed ? 'chosen' : ''}>
        <img src={fileUrl(shown.picture)} alt={shown.alt} />
        {ringed && <Ring />}
      </div>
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
        {shot && (
          <button type="button" className="jump" onClick={() => watch(shot)}>
            Watch from {clock(shot.from)}
          </button>
        )}
      </div>
    </div>
  )
}

/** Pictures of which one can be chosen, or none. */
function Options({
  item: { name, options },
  about,
}: {
  item: Item
  about: About
}): JSX.Element {
  const talking = useTalking()
  const { me } = talking
  const { sending, problem, send } = useSending()
  const choice = choiceOf(talkAbout(talking, about).comments, me)
  function choose(option: string | null): void {
    const kind = option === null ? 'neither' : 'choice'
    if (option !== choice) void send({ about, kind, option, text: '' })
  }
  const button = (option: string | null, label: string) => (
    <button
      type="button"
      className="solid"
      aria-pressed={option === choice}
      disabled={!me.mayWrite || sending}
      onClick={() => choose(option)}
    >
      {label}
    </button>
  )
  return (
    <div role="group" aria-label={`Choices: ${name}`} className="stack">
      <div className="options">
        {options.map((option) => (
          <div key={option.name} className="stack close">
            <div className={option.name === choice ? 'chosen' : ''}>
              <img src={fileUrl(option.picture)} alt={option.alt} />
              {option.name === choice && <Ring />}
            </div>
            {button(option.name, option.name)}
          </div>
        ))}
      </div>
      <div className="controls">
        {button(
          null,
          options.length === 2 ? 'Neither of them' : 'None of them'
        )}
        <span role="status">
          {choice !== undefined && 'Your answer is in, and you can change it.'}
        </span>
      </div>
      {problem !== undefined && <p role="alert">{problem}</p>}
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

function ItemPart({
  item,
  round,
  ...doing
}: Doing & { item: Item }): JSX.Element {
  const talking = useTalking()
  const about = aboutItem(round, item)
  const hasPicture = item.now !== undefined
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
            item.options.length === 0 &&
            hasWritten(talking.comments, talking.me, about)
          }
          {...doing}
        />
      )}
      <div className="stack">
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
        {item.options.length > 0 && <Options item={item} about={about} />}
        <Respond about={about} title={item.name} />
      </div>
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
        <Scenes review={review} round={round} />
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
      <Scenes review={review} round={round} />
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
