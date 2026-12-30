/** Lets people log in. It is all that a stranger ever gets. */
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

/** What the gate says about logging in. */
interface Ways {
  ways: readonly { name: string; address: string }[]
  /** Where the login service puts its proof in the address. */
  proofIn: string
}

type State =
  | { is: 'checking' | 'login' | 'failed' | 'down' }
  | { is: 'not invited'; as: string }

/** Where somebody wanted to go before they were asked to log in. */
const GOAL = 'goal'

/** Takes the proof out of the address, so that it stays nowhere. */
function takeFromAddress(proofIn: string): URLSearchParams {
  const { hash, pathname } = location
  const found = new URLSearchParams(hash.slice(1))
  if (found.has(proofIn) || found.has('error')) {
    history.replaceState(null, '', pathname)
  } else {
    sessionStorage.setItem(GOAL, `${pathname}${hash}`)
  }
  return found
}

async function enter(proof: string): Promise<State> {
  const answer = await fetch('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ proof }),
  })
  switch (answer.status) {
    case 200:
      // The same address answers with the review now
      history.replaceState(null, '', sessionStorage.getItem(GOAL) ?? '/')
      sessionStorage.removeItem(GOAL)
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
  const answer = await fetch('/ways.json')
  if (!answer.ok) return { state: { is: 'down' }, ways: [] }
  const { ways, proofIn }: Ways = await answer.json()
  const found = takeFromAddress(proofIn)
  const proof = found.get(proofIn)
  if (proof !== null) return { state: await enter(proof), ways }
  return { state: { is: found.has('error') ? 'failed' : 'login' }, ways }
}

const WaysIn = ({ ways }: { ways: Ways['ways'] }): JSX.Element => (
  <>
    <div className="ways">
      {ways.map(({ name, address }) => (
        <a key={name} className="way" href={address}>
          Continue with {name}
        </a>
      ))}
    </div>
    <p className="note">
      This site gets your name and your email address, and never your password.
    </p>
  </>
)

const Again = ({ label, go }: { label: string; go: () => void }) => (
  <div className="ways">
    <button type="button" className="way" onClick={go}>
      {label}
    </button>
  </div>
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
          <p>The service did not confirm your account. You can try it again.</p>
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
          <Again
            label="Use another account"
            go={() => setState({ is: 'login' })}
          />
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
          <Again label="Try again" go={() => location.reload()} />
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
