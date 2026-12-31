/** Who is invited to a video. */
import { z } from 'zod'
import { readShape } from '@videocontrol/project'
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

/** Each is read by itself, so that a broken one is in nobody's way. */
async function entriesIn(store: ReviewStore) {
  const keys = await store.list(KEYS.people)
  return Promise.allSettled(
    keys.map(async (key) => {
      const entry = await readEntry(store, key, invitationShape)
      return entry && { ...entry, id: key.slice(KEYS.people.length) }
    })
  )
}

/** Throws if one of them cannot be read. */
const invitationsIn = async (store: ReviewStore) =>
  (await entriesIn(store)).flatMap((one) => {
    if (one.status === 'rejected') throw one.reason
    return one.value ?? []
  })

export const peopleIn = async (
  store: ReviewStore
): Promise<readonly Invitation[]> =>
  (await invitationsIn(store)).map(({ value }) => value)

export async function invite(
  store: ReviewStore,
  { email, name, isDirector }: Omit<Invitation, 'account'>
): Promise<void> {
  const invitation = readShape(
    invitationShape,
    { email: written(email), name, isDirector, account: null },
    'The invitation'
  )
  const address = invitation.email
  if ((await peopleIn(store)).some((one) => one.email === address)) {
    throw new Error(`${address} is invited already`)
  }
  await store.set(keyOf(randomKey()), encode(invitation), null)
}

/** Shuts somebody out at once. Another invitation is a new one. */
export async function remove(store: ReviewStore, email: string): Promise<void> {
  const address = written(email)
  const entries = await entriesIn(store)
  const found = entries.flatMap((one) =>
    one.status === 'fulfilled' && one.value?.value.email === address
      ? one.value
      : []
  )
  if (found.length === 0) {
    const isSure = entries.every(({ status }) => status === 'fulfilled')
    throw new Error(
      isSure
        ? `${address} is not invited`
        : `${address} was not found, but an invitation cannot be read`
    )
  }
  for (const { id } of found) await store.delete(keyOf(id))
}

/** Whether an invitation belongs to this account, and to no other one. */
export const isOf = (
  { account }: Invitation,
  { issuer, id }: Pick<Proven, 'issuer' | 'id'>
): boolean => account?.issuer === issuer && account.id === id

/**
 * The id of the invitation that an account may use, which is its own from then
 * on. Undefined if there is none.
 */
export async function admit(
  store: ReviewStore,
  proven: Proven
): Promise<string | undefined> {
  const { issuer, id, email, emailVerified } = proven
  if (!emailVerified) return undefined
  const invitations = await invitationsIn(store)
  const own = invitations.find(({ value }) => isOf(value, proven))
  if (own) return own.id
  const free = invitations.find(
    ({ value }) => value.account === null && value.email === written(email)
  )
  if (!free) return undefined
  const taken: Invitation = { ...free.value, account: { issuer, id } }
  if (await store.set(keyOf(free.id), encode(taken), free.mark)) return free.id
  // Somebody was faster, perhaps the same person in another window
  const now = await invitationWith(store, free.id)
  return now && isOf(now, proven) ? free.id : undefined
}
