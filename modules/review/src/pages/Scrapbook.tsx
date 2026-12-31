/** Ideas on the way to a video, which are not part of it. */
import { groupId, roundHref, scrapId } from '@/pages/places'
import { Respond } from '@/pages/Respond'
import { ScrapThing } from '@/pages/Thing'
import { dayText, FATES } from '@/pages/words'
import { useTalking } from '@/pages/talking'
import type { Scrap, Shown } from '@/view'

function ScrapPart({ scrap }: { scrap: Scrap }): JSX.Element {
  const { id, name, note, is, seen, fate } = scrap
  const { rounds } = useTalking()
  const place = scrapId(scrap)
  const title = `${place}-name`
  return (
    <article
      id={place}
      className={`stop scrap scrap-is-${is.type}`}
      tabIndex={-1}
      aria-labelledby={title}
    >
      <ScrapThing scrap={scrap} isChosen={fate === 'chosen'} />
      <div>
        <h3 id={title}>{name}</h3>
        {note !== undefined && <p className="text">{note}</p>}
        {fate !== undefined && <p>{FATES[fate]}</p>}
      </div>
      <Respond about={{ type: 'scrap', scrap: id }} title={name} />
      {seen?.by === 'round' && (
        <a className="in-round" href={roundHref(seen.round, rounds)}>
          In round {seen.round}
        </a>
      )}
    </article>
  )
}

function lead({ me, edition }: Shown): string {
  const all = 'Nothing here is part of it.'
  // Online there is nothing else, for the director as well
  return me.isDirector && edition === null
    ? `Ideas for this video, as they came. ${all} Guests see only what a round shows them.`
    : `Ideas from the way to this video. ${all}`
}

export function Scrapbook({ shown }: { shown: Shown }): JSX.Element {
  const { scrapbook, me } = shown
  return (
    <>
      <div className="stack">
        <h1>Scrapbook</h1>
        <p className="lead">{lead(shown)}</p>
      </div>
      {scrapbook.map((group) => {
        const id = groupId(group, shown)
        return (
          <section key={id} id={id} className="stop part">
            <div className="stack">
              <h2>{group.name}</h2>
              <p className="text">
                {group.says} <span className="small">{dayText(group.at)}</span>
              </p>
            </div>
            <div className="scraps">
              {group.scraps.map((scrap) => (
                <ScrapPart key={scrap.id} scrap={scrap} />
              ))}
            </div>
          </section>
        )
      })}
      {scrapbook.length === 0 && (
        <p className="part text">
          {me.isDirector
            ? 'Nothing is in here yet. Give the agent a film, a picture, a sound or a thought in the chat, and it goes here.'
            : 'Nothing is shown here yet.'}
        </p>
      )}
    </>
  )
}
