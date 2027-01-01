/** What the screening held back, or has not seen yet. Only for the director. */
import { useSending, useTalking } from '@/pages/talking'
import { placeOfAbout } from '@/pages/places'
import { Said } from '@/pages/Comments'
import { PlaceRow } from '@/pages/Respond'
import type { Hold } from '@/screening'
import { answeredIn, waiting } from '@/talk'
import type { Comment, Shown, Waits } from '@/view'

/** Those that the director can still let through or keep back. */
export const heldIn = ({
  comments,
}: Pick<Shown, 'comments'>): readonly Comment[] =>
  comments.filter(({ waits }) => waits && waits.is !== 'kept back')

/** What has passed and no round has answered yet. */
export const cameIn = ({
  comments,
  rounds,
}: Pick<Shown, 'comments' | 'rounds'>): readonly Comment[] =>
  waiting(comments, answeredIn(rounds)).filter(({ waits }) => !waits)

const REASONS: Record<Hold, string> = {
  instruction: 'It may tell the agent what to do',
  request: 'It may ask for something other than changes to the video',
  claim: 'It may claim to speak for you or for somebody else',
  hidden: 'It may hide something',
  unclear: 'It was not clear whether it is about the video',
}

const whyText = ({ is, reason }: Waits): string =>
  is === 'held' && reason ? REASONS[reason] : 'Not screened yet'

function Judge({ held }: { held: string }): JSX.Element {
  const { sending, problem, judge } = useSending()
  return (
    <div className="stack close">
      <div className="controls">
        {(
          [
            ['Let it through', true],
            ['Keep it back', false],
          ] as const
        ).map(([label, passes]) => (
          <button
            key={label}
            type="button"
            className="solid"
            disabled={sending}
            onClick={() => void judge(held, passes)}
          >
            {label}
          </button>
        ))}
      </div>
      {problem !== undefined && <p role="alert">{problem}</p>}
    </div>
  )
}

export function Held({ shown }: { shown: Shown }): JSX.Element | null {
  const { me } = useTalking()
  const held = heldIn(shown)
  if (held.length === 0) return null
  return (
    <section id="held" className="stop part" tabIndex={-1}>
      <div className="stack close">
        <h2>Not passed on yet</h2>
        <p className="text">
          Only you and those who wrote these can read them. The agent does not
          know what they say.
        </p>
      </div>
      <div>
        {held.map((comment) => (
          <PlaceRow key={comment.id} place={placeOfAbout(shown, comment.about)}>
            <div className="stack close">
              <Said comment={comment} me={me} />
              <span className="small">
                {comment.waits && whyText(comment.waits)}
              </span>
              {comment.key !== undefined && me.mayWrite && (
                <Judge held={comment.key} />
              )}
            </div>
          </PlaceRow>
        ))}
      </div>
    </section>
  )
}
