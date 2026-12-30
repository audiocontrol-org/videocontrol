import type { ReactNode } from 'react'
import { Lock } from '@/pages/Binding'
import { Options } from '@/pages/Options'
import { fileUrl } from '@/pages/parts'
import { aboutItem, itemId, placeOfAbout, type Place } from '@/pages/places'
import { Said } from '@/pages/Respond'
import { Scenes } from '@/pages/Round'
import { choiceOf, talkAbout } from '@/pages/talking'
import { answeredIn, waiting } from '@/talk'
import type { About, Item, Lockable, Round, Shown } from '@/view'

/** What the director has not decided, with the round that asks. Newest first. */
export const openDecisions = ({
  rounds,
}: Pick<Shown, 'rounds'>): readonly { round: Round; item: Item }[] =>
  rounds
    .flatMap((round) => round.items.map((item) => ({ round, item })))
    .filter(({ item: { decision } }) => decision?.opens !== undefined)
    .reverse()

const countOf = (count: number, one: string, many: string): string[] =>
  count === 0 ? [] : [count === 1 ? `One ${one}` : `${count} ${many}`]

/** What waits for the director. Empty if nothing does. */
export function waitingText(shown: Shown): string {
  const undecided = openDecisions(shown).filter(
    ({ round, item }) =>
      choiceOf(talkAbout(shown, aboutItem(round, item)).comments, shown.me) ===
      undefined
  )
  const [first = '', ...rest] = [
    ...countOf(undecided.length, 'decision is yours', 'decisions are yours'),
    ...countOf(
      shown.lockable.length,
      'thing can be locked',
      'things can be locked'
    ),
  ]
  return [first, ...rest.map((text) => text.toLowerCase())].join(', ')
}

/** Something beside its picture, with the way to where it is. */
const PlaceRow = ({
  place: { name, href, picture },
  children,
}: {
  place: Place
  children: ReactNode
}): JSX.Element => (
  <div className="came">
    {picture === undefined ? <span /> : <img src={fileUrl(picture)} alt="" />}
    {children}
    <div>
      {name}
      <br />
      <a href={href}>
        {href.startsWith('/archive')
          ? 'Open in the archive'
          : 'Open on the review page'}
      </a>
    </div>
  </div>
)

function LockRow({
  review,
  lockable,
}: {
  review: Shown
  lockable: Lockable
}): JSX.Element {
  const { scene, isAgain } = lockable
  const about: About =
    scene === undefined ? { type: 'video' } : { type: 'scene', scene }
  return (
    <PlaceRow place={placeOfAbout(review, about)}>
      <div className="stack close">
        <Lock lockable={lockable} />
        <span className="small">
          {isAgain ? 'Still fits as it is' : 'Made, and not locked yet'}
        </span>
      </div>
    </PlaceRow>
  )
}

/** What came in, and what waits for a decision. Only the director sees it. */
export function Responses({ shown }: { shown: Shown }): JSX.Element {
  const { lockable, comments, rounds, me } = shown
  const came = waiting(comments, answeredIn(rounds))
  return (
    <>
      <div className="stack">
        <h1>Responses</h1>
        <p className="lead" role="status">
          <b>{waitingText(shown) || 'Nothing waits for you'}.</b> Only you see
          this page.
        </p>
      </div>
      {openDecisions(shown).map(({ round, item }) => (
        <section
          key={itemId(round, item)}
          id={`decide-${itemId(round, item)}`}
          className="stop part"
          tabIndex={-1}
        >
          <div className="stack close">
            <h2>{item.name}</h2>
            <p className="text">{item.says}</p>
            <Scenes review={shown} items={[item]} />
          </div>
          <Options item={item} about={aboutItem(round, item)} isOver={false} />
        </section>
      ))}
      {lockable.length > 0 && (
        <section id="lock" className="stop part" tabIndex={-1}>
          <div className="stack close">
            <h2>Ready to lock</h2>
            <p className="text">
              These are made, or still fit after a change. What is locked stays
              as it is until you open it again.
            </p>
          </div>
          <div className="stack">
            {lockable.map((one) => (
              <LockRow key={one.locks.join()} review={shown} lockable={one} />
            ))}
          </div>
        </section>
      )}
      <section id="came" className="stop part" tabIndex={-1}>
        <div className="stack close">
          <h2>What the agent has</h2>
          <p className="text">
            {came.length === 0
              ? 'Every comment was answered in a round.'
              : 'Tell it in the chat what to do with these. Until you do, they are wishes.'}
          </p>
        </div>
        <div>
          {came.map((comment) => (
            <PlaceRow
              key={comment.id}
              place={placeOfAbout(shown, comment.about)}
            >
              <Said comment={comment} me={me} />
            </PlaceRow>
          ))}
        </div>
      </section>
    </>
  )
}
