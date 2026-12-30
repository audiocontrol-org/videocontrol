/** Knows a browser again after somebody has logged in with it. */
import { z } from 'zod'
import { invitationWith, type Invitation } from '@/people'
import {
  encode,
  hashOf,
  KEYS,
  randomKey,
  readEntry,
  type ReviewStore,
} from '@/store'

const NAME = '__Host-review'
/** In seconds. */
const LASTS = 30 * 24 * 60 * 60

const sessionShape = z.strictObject({
  /** The id of the invitation. Without it the session is worth nothing. */
  invitation: z.string(),
  /** In milliseconds, as Date.now gives it. */
  begun: z.number(),
})

const cookie = (value: string, seconds: number): string =>
  `${NAME}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`

/** Only the hash is kept, so that nobody can log in with what is in the store. */
const entryOf = async (key: string): Promise<string> =>
  `${KEYS.sessions}${await hashOf(key)}`

/** What the browser sent. The id lets both entries be read at the same time. */
function sentWith(request: Request): { id: string; key: string } | undefined {
  const [, id, key] =
    new RegExp(`(?:^|; )${NAME}=([0-9a-f]{64})\\.([0-9a-f]{64})(?:;|$)`).exec(
      request.headers.get('cookie') ?? ''
    ) ?? []
  return id === undefined || key === undefined ? undefined : { id, key }
}

/** The same request for somebody whom the session does not concern. */
export function withoutSession(request: Request): Request {
  const headers = new Headers(request.headers)
  const others = (headers.get('cookie') ?? '')
    .split(/; */)
    .filter((one) => one !== '' && !one.startsWith(`${NAME}=`))
  if (others.length > 0) headers.set('cookie', others.join('; '))
  else headers.delete('cookie')
  return new Request(request, { headers, redirect: 'manual' })
}

/** Returns the cookie for the browser. */
export async function begin(
  store: ReviewStore,
  invitation: string
): Promise<string> {
  const key = randomKey()
  const session = { invitation, begun: Date.now() }
  await store.set(await entryOf(key), encode(session), null)
  return cookie(`${invitation}.${key}`, LASTS)
}

/** Whose browser it is, if they are still invited. */
export async function personOf(
  store: ReviewStore,
  request: Request
): Promise<Invitation | undefined> {
  const sent = sentWith(request)
  if (!sent) return undefined
  const [session, invitation] = await Promise.all([
    readEntry(store, await entryOf(sent.key), sessionShape),
    invitationWith(store, sent.id),
  ])
  if (!session || session.value.invitation !== sent.id) return undefined
  const isOver = Date.now() - session.value.begun > LASTS * 1000
  return isOver ? undefined : invitation
}

/** Returns the cookie that takes the place of the one before. */
export async function end(
  store: ReviewStore,
  request: Request
): Promise<string> {
  const sent = sentWith(request)
  if (sent) await store.delete(await entryOf(sent.key))
  return cookie('', 0)
}
