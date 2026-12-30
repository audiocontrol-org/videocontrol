/** Who is invited to a review. */
import { z } from 'zod'
import type { Proven } from '@/login'
import { encode, KEYS, randomKey, readEntry, type ReviewStore } from '@/store'

const invitationShape = z.strictObject({
  email: z.email(),
  /** As the director calls them. Others see it beside their words. */
  name: z.string().regex(/\S/, 'must not be empty'),
  isDirector: z.boolean(),
  /** The one that came first with this address. No other one can have it. */
  account: z.strictObject({ issuer: z.string(), id: z.string() }).nullable(),
})
export type Invitation = z.output<typeof invitationShape>

const written = (email: string): string => email.trim().toLowerCase()
const keyOf = (id: string): string => `${KEYS.people}${id}`

export const invitationWith = async (
  store: ReviewStore,
  id: string
): Promise<Invitation | undefined> =>
  (await readEntry(store, keyOf(id), invitationShape))?.value

async function invitationsIn(store: ReviewStore) {
  const keys = await store.list(KEYS.people)
  const found = await Promise.all(
    keys.map(async (key) => {
      const entry = await readEntry(store, key, invitationShape)
      return entry && { ...entry, id: key.slice(KEYS.people.length) }
    })
  )
  return found.flatMap((one) => one ?? [])
}

export const peopleIn = async (
  store: ReviewStore
): Promise<readonly Invitation[]> =>
  (await invitationsIn(store)).map(({ value }) => value)

export async function invite(
  store: ReviewStore,
  { email, name, isDirector }: Omit<Invitation, 'account'>
): Promise<void> {
  const address = z.email().parse(written(email))
  if ((await peopleIn(store)).some((one) => one.email === address)) {
    throw new Error(`${address} is invited already`)
  }
  const invitation: Invitation = {
    ...{ email: address, name, isDirector, account: null },
  }
  await store.set(keyOf(randomKey()), encode(invitation), null)
}

/** Shuts somebody out at once. Another invitation is a new one. */
export async function remove(store: ReviewStore, email: string): Promise<void> {
  const address = written(email)
  const found = (await invitationsIn(store)).filter(
    ({ value }) => value.email === address
  )
  if (found.length === 0) throw new Error(`${address} is not invited`)
  for (const { id } of found) await store.delete(keyOf(id))
}

/**
 * The id of the invitation that an account may use, which is its own from then
 * on. Undefined if there is none.
 */
export async function admit(
  store: ReviewStore,
  { issuer, id, email, emailVerified }: Proven
): Promise<string | undefined> {
  if (!emailVerified) return undefined
  const isOwn = ({ account }: Invitation) =>
    account?.issuer === issuer && account.id === id
  const invitations = await invitationsIn(store)
  const own = invitations.find(({ value }) => isOwn(value))
  if (own) return own.id
  const free = invitations.find(
    ({ value }) => value.account === null && value.email === written(email)
  )
  if (!free) return undefined
  const taken: Invitation = { ...free.value, account: { issuer, id } }
  if (await store.set(keyOf(free.id), encode(taken), free.mark)) return free.id
  // Somebody was faster, perhaps the same person in another window
  const now = await invitationWith(store, free.id)
  return now && isOwn(now) ? free.id : undefined
}
