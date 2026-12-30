/** Buttons whose press counts at once. Only the director has them. */
import { useState } from 'react'
import { lockLabel } from '@/labels'
import { useSending, useTalking } from '@/pages/talking'
import type { Lockable, Press } from '@/view'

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
  const { me } = useTalking()
  const { sending, problem, press: send } = useSending()
  const [asked, setAsked] = useState(false)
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
