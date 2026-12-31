/** Ideas on the way to a video, which are not part of it. */
import { groupId, roundHref, scrapId } from '@/pages/places'
import { Respond } from '@/pages/Respond'
import { ScrapThing } from '@/pages/Thing'
import { dayText, FATES } from '@/pages/words'
import { useSending, useTalking } from '@/pages/talking'
import { shownIn } from '@/scraps'
import type { Scrap, Shown } from '@/view'

/** For the director, and only where the scrapbook itself is. */
function Keeping({ scrap }: { scrap: Scrap }): JSX.Element | null {
  const { me, edition } = useTalking()
  const { sending, problem, keep } = useSending()
  const { id, name, is, isKept } = scrap
  if (!me.isDirector || !me.mayWrite || edition !== null) return null
  if (shownIn(scrap) !== undefined || is.type === 'missing') return null
  const label = isKept ? 'Share' : 'Keep to myself'
  return (
    <div className="keeping">
      <button
        type="button"
        className="plain"
        aria-label={`${label}: ${name}`}
        disabled={sending}
        onClick={() => void keep(id, !isKept)}
      >
        {label}
      </button>
      <span role="status" className="small">
        {isKept && 'Only you see this, online from the next “publish” on.'}
      </span>
      {problem !== undefined && <p role="alert">{problem}</p>}
    </div>
  )
}

function ScrapPart({ scrap }: { scrap: Scrap }): JSX.Element {
  const { id, name, note, is, namedIn, fate } = scrap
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
      {namedIn?.by === 'round' && (
        <a className="in-round" href={roundHref(namedIn.round, rounds)}>
          In round {namedIn.round}
        </a>
      )}
      <Keeping scrap={scrap} />
    </article>
  )
}

function lead({ me, edition, keptBack }: Shown): string {
  const all = 'Ideas for this video, as they came. Nothing here is part of it.'
  if (!me.isDirector) return all
  if (edition === null) {
    return `${all} Everybody you invite sees this page, online after the next “publish”, but not what you keep to yourself.`
  }
  if (keptBack === 0) return all
  const what = keptBack === 1 ? 'One more is' : `${keptBack} more are`
  return `${all} ${what} only on your computer, because you keep ${keptBack === 1 ? 'it' : 'them'} to yourself.`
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
            : 'Nothing is in here yet.'}
        </p>
      )}
    </>
  )
}
