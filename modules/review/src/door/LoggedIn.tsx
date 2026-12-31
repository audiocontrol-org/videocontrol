import { useState } from 'react'
import { logOut } from '@/door/visitor'
import type { Visitor } from '@/videosHere'

export const NOT_NOW = 'It does not work at the moment. Try it again later'

function whoText({ name, isDirector, isLoggedIn }: Visitor): string {
  if (isLoggedIn) return `You are logged in as ${name}`
  return isDirector ? 'You are the director' : `You are ${name}`
}

/** Who looks, and the way out for whoever has logged in. */
export function LoggedIn({ me }: { me: Visitor }): JSX.Element {
  const [failed, setFailed] = useState(false)
  return (
    <div className="visitor">
      <span>{whoText(me)}</span>
      {me.isLoggedIn && (
        <button
          type="button"
          onClick={() => logOut().catch(() => setFailed(true))}
        >
          Log out
        </button>
      )}
      {failed && <span role="alert">{NOT_NOW}</span>}
    </div>
  )
}
