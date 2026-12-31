/** Buttons whose press counts at once. Only the director has them. */
import { useState } from 'react'
import { lockLabel } from '@/labels'
import { useSending, useTalking } from '@/pages/talking'
import { dayText } from '@/pages/words'
import { pressingOf } from '@/talk'
import type { Lockable, Press, Pressing } from '@/view'

const isSame = (one: Press, other: Press): boolean =>
  one.type === 'lock' ||
  (other.type === 'decide' && one.option === other.option)

/** What became of a press online, until the review itself shows it. */
function Made({ made: { state, at, why } }: { made: Pressing }): JSX.Element {
  switch (state) {
    case 'waiting':
      return (
        <p role="status">
          You decided this on {dayText(at)}. The agent gets it when it looks
          here next.
        </p>
      )
    case 'recorded':
      return (
        <p role="status">
          You decided this on {dayText(at)}, and it is in the project. The next
          version of this page shows it.
        </p>
      )
    case 'not possible':
      return (
        <p role="status">
          This was not possible any more. {why}. The next version of this page
          shows what you can decide.
        </p>
      )
  }
}

/** Says first what it would do, unless nothing changes by it. */
export function Binding({
  label,
  press,
  mark,
  opens,
  atOnce = false,
}: {
  label: string
  press: Press
  mark: string
  /** What has to be looked at again then. */
  opens: string
  atOnce?: boolean
}): JSX.Element | null {
  const { me, pressed } = useTalking()
  const { sending, problem, press: send } = useSending()
  const [asked, setAsked] = useState(false)
  const made = pressingOf(pressed, press)
  if (made) return isSame(made.press, press) ? <Made made={made} /> : null
  if (!me.isDirector || !me.mayWrite) return null
  const button = (text: string, onClick: () => void, look = '') => (
    <button
      type="button"
      className={`solid ${look}`}
      disabled={sending}
      onClick={onClick}
    >
      {text}
    </button>
  )
  const now = () => void send(press, mark)
  return (
    <div className="stack close binding">
      {asked ? (
        <div role="group" aria-label={label} className="form">
          <b>{label}</b>
          <p>
            This counts at once.{' '}
            {opens !== '' && `These open and are looked at again: ${opens}. `}
            To change it later, tell the agent in the chat.
          </p>
          <div className="controls">
            {button('Yes', now, 'dark')}
            {button('Not yet', () => setAsked(false))}
          </div>
        </div>
      ) : (
        button(label, atOnce ? now : () => setAsked(true))
      )}
      {problem !== undefined && <p role="alert">{problem}</p>}
    </div>
  )
}

export const Lock = ({ lockable }: { lockable: Lockable }): JSX.Element => (
  <Binding
    label={lockLabel(lockable)}
    press={{ type: 'lock', locks: [...lockable.locks] }}
    mark={lockable.mark}
    opens={lockable.opens}
    atOnce={lockable.isAgain && lockable.opens === ''}
  />
)
