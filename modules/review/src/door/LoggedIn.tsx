import { useState } from 'react'
import { logOut } from '@/door/visitor'

export const NOT_NOW = 'It does not work at the moment. Try it again later'

/** Who is logged in, and the way out. */
export function LoggedIn({ as }: { as: string | undefined }): JSX.Element {
  const [failed, setFailed] = useState(false)
  return (
    <>
      {as !== undefined && (
        <span className="small">You are logged in as {as}</span>
      )}
      <button
        type="button"
        className="jump"
        onClick={() => logOut().catch(() => setFailed(true))}
      >
        Log out
      </button>
      {failed && <span role="alert">{NOT_NOW}</span>}
    </>
  )
}
