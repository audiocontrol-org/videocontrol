/**
 * Knows a browser again after somebody has logged in with it. A session belongs
 * to an account, and one login is enough for all videos of a place.
 */
import { z } from 'zod'
import type { Proven } from '@/login'
import { admit, invitationWith, isOf, type Invitation } from '@/people'
import { sectionOf } from '@/section'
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

/** The ids of the invitations of an account, by the names of the videos. */
export type Seats = Readonly<Record<string, string>>

const sessionShape = z.strictObject({
  /** What the login service vouched for. */
  proven: z.strictObject({
    issuer: z.string(),
    id: z.string(),
    email: z.string(),
    emailVerified: z.boolean(),
  }) satisfies z.ZodType<Proven>,
  seats: z.record(z.string(), z.string()) satisfies z.ZodType<Seats>,
  /** In milliseconds, as Date.now gives it. */
  begun: z.number(),
})

export interface Session {
  /** Where it is kept, and as what. */
  entry: string
  mark: string
  value: z.output<typeof sessionShape>
}

const cookie = (value: string, seconds: number): string =>
  `${NAME}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`

/** Only the hash is kept, so that nobody can log in with what is in the store. */
const entryOf = async (key: string): Promise<string> =>
  `${KEYS.sessions}${await hashOf(key)}`

/** The key that the browser sent. */
const sentWith = (request: Request): string | undefined =>
  new RegExp(`(?:^|; )${NAME}=([0-9a-f]{64})(?:;|$)`).exec(
    request.headers.get('cookie') ?? ''
  )?.[1]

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
  proven: Proven,
  seats: Seats = {}
): Promise<string> {
  const key = randomKey()
  const session: Session['value'] = { proven, seats, begun: Date.now() }
  await store.set(await entryOf(key), encode(session), null)
  return cookie(key, LASTS)
}

/** Whose browser it is. That alone opens nothing. */
export async function sessionOf(
  store: ReviewStore,
  request: Request
): Promise<Session | undefined> {
  const key = sentWith(request)
  if (key === undefined) return undefined
  const entry = await entryOf(key)
  const found = await readEntry(store, entry, sessionShape)
  if (!found || Date.now() - found.value.begun > LASTS * 1000) return undefined
  return { entry, ...found }
}

/**
 * The invitation of somebody to a video, as it is now. Undefined if there is
 * none. One that came after the login counts, too.
 */
export async function personIn(
  store: ReviewStore,
  { entry, mark, value }: Session,
  name: string
): Promise<Invitation | undefined> {
  const { proven, seats } = value
  const section = sectionOf(store, name)
  if (Object.hasOwn(seats, name)) {
    const invitation = await invitationWith(section, seats[name])
    if (invitation && isOf(invitation, proven)) return invitation
  }
  const seat = await admit(section, proven)
  if (seat === undefined) return undefined
  // If another request was faster, the next one looks again
  const changed = { ...value, seats: { ...seats, [name]: seat } }
  await store.set(entry, encode(changed), mark)
  return invitationWith(section, seat)
}

/** Returns the cookie that takes the place of the one before. */
export async function end(
  store: ReviewStore,
  request: Request
): Promise<string> {
  const key = sentWith(request)
  if (key !== undefined) await store.delete(await entryOf(key))
  return cookie('', 0)
}
