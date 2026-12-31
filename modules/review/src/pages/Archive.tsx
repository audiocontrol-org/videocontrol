import { roundId } from '@/pages/places'
import { ItemPart, Scenes } from '@/pages/Round'
import { dayText } from '@/pages/words'
import { roundsInArchive } from '@/talk'
import type { Review } from '@/view'

/** Rounds that newer ones have followed. Nobody answers here any more. */
export const Archive = ({ review }: { review: Review }): JSX.Element => {
  const rounds = roundsInArchive(review.rounds)
  return (
    <>
      <div className="stack">
        <h1>Archive</h1>
        <p className="lead">
          {rounds.length === 0
            ? 'There are no finished rounds yet.'
            : 'Finished rounds, newest first. Nothing here needs an answer. A yellow ring marks what was chosen.'}
        </p>
      </div>
      {rounds.map((round) => (
        <section
          key={round.number}
          id={roundId(round)}
          className="stop part archived"
          tabIndex={-1}
        >
          <div className="stack close">
            <h2>Round {round.number}</h2>
            <span>{dayText(round.at)}</span>
            <Scenes review={review} items={round.items} />
          </div>
          <div className="stack">
            <h3>{round.title}</h3>
            <p className="text">{round.says}</p>
            <div className="items">
              {round.items.map((item) => (
                <ItemPart key={item.id} {...{ review, round, item }} isOver />
              ))}
            </div>
          </div>
        </section>
      ))}
      {rounds.length > 0 && (
        <p>
          Do you want to come back to one of these?{' '}
          <a href="./#video">Write about the whole video</a> on the review page.
        </p>
      )}
    </>
  )
}
