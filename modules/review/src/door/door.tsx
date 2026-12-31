/** Lets people log in. It is all that a stranger ever gets. */
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  rememberBegun,
  rememberGoal,
  takeBegun,
  takeFromAddress,
} from '@/door/goal'
import { askForWays, endLogin, type Ways } from '@/door/visitor'

type State =
  | { is: 'checking' | 'login' | 'failed' | 'down' }
  | { is: 'not invited' | 'not here'; as: string }

async function enter(proof: string): Promise<State> {
  const answer = await fetch('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ proof }),
  })
  switch (answer.status) {
    case 200:
      // The same address answers with the review now
      location.reload()
      return { is: 'checking' }
    case 401:
      return { is: 'failed' }
    case 403:
      return { is: 'not invited', as: (await answer.json()).notInvited }
    default:
      return { is: 'down' }
  }
}

async function begin(): Promise<{ state: State; ways: Ways['ways'] }> {
  const found = takeFromAddress()
  if (!found) rememberGoal()
  const known = await askForWays()
  if (!known) return { state: { is: 'down' }, ways: [] }
  const { ways, proofIn, as } = known
  const proof = found?.get(proofIn) ?? null
  if (proof !== null) {
    const state: State = takeBegun() ? await enter(proof) : { is: 'failed' }
    return { state, ways }
  }
  if (found?.has('error')) return { state: { is: 'failed' }, ways }
  // Whoever is in and sees this page all the same may not see what is here
  return { state: as ? { is: 'not here', as } : { is: 'login' }, ways }
}

const WaysIn = ({ ways }: { ways: Ways['ways'] }): JSX.Element => (
  <>
    <div className="ways">
      {ways.map(({ name, address }) => (
        <a key={name} className="way" href={address} onClick={rememberBegun}>
          Continue with {name}
        </a>
      ))}
    </div>
    <p className="note">
      This site gets your name and your email address, and never your password.
    </p>
  </>
)

const Way = ({ label, go }: { label: string; go: () => void }) => (
  <button type="button" className="way" onClick={go}>
    {label}
  </button>
)

const OtherAccount = ({ setState }: { setState: (state: State) => void }) => (
  <Way
    label="Use another account"
    go={() =>
      // Or the first page would still belong to the account before
      endLogin().then(
        () => setState({ is: 'login' }),
        () => setState({ is: 'down' })
      )
    }
  />
)

function Door(): JSX.Element {
  const [state, setState] = useState<State>({ is: 'checking' })
  const [ways, setWays] = useState<Ways['ways']>([])
  useEffect(() => {
    begin().then(
      (begun) => {
        setWays(begun.ways)
        setState(begun.state)
      },
      () => setState({ is: 'down' })
    )
  }, [])
  switch (state.is) {
    case 'checking':
      return <p>One moment</p>
    case 'login':
      return (
        <>
          <h1>Log in to the review</h1>
          <p>
            Use the account that has the email address you were invited with.
          </p>
          <WaysIn ways={ways} />
        </>
      )
    case 'failed':
      return (
        <>
          <h1>The login did not work</h1>
          <p>Your account was not confirmed here. You can try it again.</p>
          <WaysIn ways={ways} />
        </>
      )
    case 'not invited':
      return (
        <>
          <h1>This account is not invited</h1>
          <p>
            You are logged in as {state.as}. If you were invited with another
            address, use the account that has it.
          </p>
          <p>
            If this is the address you want to use, tell the person who sent you
            the link.
          </p>
          <div className="ways">
            <OtherAccount setState={setState} />
          </div>
        </>
      )
    case 'not here':
      return (
        <>
          <h1>You cannot open this page</h1>
          <p>
            You are logged in as {state.as}. This account is not invited to what
            is here, or it is not shown at the moment.
          </p>
          <div className="ways">
            {location.pathname !== '/' && (
              <a className="way" href="/">
                Your videos
              </a>
            )}
            <OtherAccount setState={setState} />
          </div>
        </>
      )
    case 'down':
      return (
        <>
          <h1>Login does not work right now</h1>
          <p>
            The service that checks accounts does not answer. Nothing you wrote
            is lost.
          </p>
          <div className="ways">
            <Way label="Try again" go={() => location.reload()} />
          </div>
        </>
      )
  }
}

const place = document.getElementById('door')
if (!place) throw new Error('The page has no place for the login')
createRoot(place).render(
  <div className="screen">
    <Door />
  </div>
)
