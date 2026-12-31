import { Lock } from '@/pages/Binding'
import { Row } from '@/pages/parts'
import { Viewable } from '@/pages/Viewable'
import { dayText, foundText } from '@/pages/words'
import type { Lockable, Opening } from '@/view'

export const openingId = ({ entry }: Opening): string => `opened-${entry}`
export const openingTitle = ({ isNew, what }: Opening): string =>
  `${isNew ? 'New' : 'Open again'}: ${what}`
export const openingCount = ({ done, all }: Opening): string =>
  `${done} of ${all} looked at`

const Holds = ({
  when,
  words,
}: {
  when: string
  words: readonly string[]
}): JSX.Element | null =>
  words.length === 0 ? null : (
    <div>
      <dt className="small">{when}</dt>
      {words.map((one) => (
        <dd key={one}>{one}</dd>
      ))}
    </div>
  )

/** One change, in the words of who wanted it, and what was found since. */
export const OpeningPart = ({
  opening,
  lockable,
}: {
  opening: Opening
  lockable: readonly Lockable[]
}): JSX.Element => (
  <section id={openingId(opening)} className="stop part">
    <div className="wrap">
      <div className="stack" style={{ flex: '2 1 420px' }}>
        <h2>{openingTitle(opening)}</h2>
        <blockquote>
          “{opening.words}”
          <br />
          <span className="small">The director, {dayText(opening.at)}</span>
        </blockquote>
        <p className="text">
          What was made for it is looked at again: first the story, then the
          stills, then the video. Whatever still fits stays as it is.
        </p>
      </div>
      <dl className="stack" style={{ flex: '1 1 300px' }}>
        <Holds
          when={opening.now.length === 0 ? 'Until it was opened' : 'Before'}
          words={opening.before}
        />
        <Holds when="Now" words={opening.now} />
      </dl>
    </div>
    <div>
      <p className="time" style={{ paddingBottom: 12 }}>
        {openingCount(opening)}
      </p>
      {opening.findings.map(({ found, things }) => (
        <Row key={found} name={<b>{foundText(found)}</b>}>
          {things.map(({ name, why, picture }) => (
            <div key={`${name} ${why}`} className="thing">
              {picture !== undefined && <Viewable id={picture} alt={name} />}
              <div>
                <b>{name}</b>
                {why !== undefined && (
                  <>
                    <br />
                    {why}
                  </>
                )}
              </div>
            </div>
          ))}
          {found === 'fits' &&
            lockable
              .filter(({ isAgain }) => isAgain)
              .map((one) => <Lock key={one.title} lockable={one} />)}
        </Row>
      ))}
    </div>
  </section>
)
