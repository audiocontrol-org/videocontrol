/** What people write and decide online. It waits in the store to be fetched. */
import { z } from 'zod'
import { atOnce } from '@/atOnce'
import { commentShape } from '@/comments'
import { pressShape } from '@/decisions'
import type { Taking } from '@/gate'
import { HOLDS } from '@/screening'
import { encode, hashOf, KEYS, readEntry, type ReviewStore } from '@/store'
import { subjectOf } from '@/talk'
import type { Comment, Pressing } from '@/view'

const keptComment = commentShape.omit({ id: true, key: true }).extend({
  /** What was shown to whoever wrote it. */
  edition: z.string().nullable(),
  /** Once it is fetched, the project has it or is about to. */
  state: z.enum(['waiting', 'passed', 'fetched', 'held', 'kept back']),
  /** Why the screening held it. */
  reason: z.enum(HOLDS).nullable(),
  /** The one that rounds use. Null until the project has it. */
  number: z.int().positive().nullable(),
})
export type KeptComment = z.output<typeof keptComment>

/** Whether it still has to be screened or brought into the project. */
export const isUnfetched = ({
  state,
  number,
}: Pick<KeptComment, 'state' | 'number'>): boolean =>
  state === 'waiting' ||
  state === 'passed' ||
  (state === 'fetched' && number === null)

const entryOf = (key: string): string => `${KEYS.comments}${key}`
/** What the page calls the comment that is kept there. */
export const keyIn = (entry: string): string =>
  entry.slice(KEYS.comments.length)

const keptPress = pressShape.extend({
  edition: z.string().nullable(),
  /** What it said on the button, and what it would open. */
  ...{ words: z.string(), opens: z.string(), at: z.iso.datetime() },
  state: z.enum(['waiting', 'recorded', 'not possible']),
  why: z.string().nullable(),
})
export type KeptPress = z.output<typeof keptPress>

/** Something in the store, with what is needed to change it. */
export interface Kept<Value> {
  key: string
  mark: string
  value: Value
}

/** The oldest first. What cannot be read is counted and left out. */
async function readAll<Shape extends z.ZodType<{ at: string }>>(
  store: ReviewStore,
  prefix: string,
  shape: Shape
): Promise<{ found: Kept<z.output<Shape>>[]; unreadable: number }> {
  const found: Kept<z.output<Shape>>[] = []
  let unreadable = 0
  await atOnce(await store.list(prefix), async (key) => {
    // Without the error, because words that nobody has screened may be in it
    const entry = await readEntry(store, key, shape).catch(() => null)
    if (entry === null) unreadable += 1
    else if (entry) found.push({ key, ...entry })
  })
  found.sort((one, other) => one.value.at.localeCompare(other.value.at))
  return { found, unreadable }
}

export const commentsIn = (store: ReviewStore) =>
  readAll(store, KEYS.comments, keptComment)
export const pressesIn = (store: ReviewStore) =>
  readAll(store, KEYS.presses, keptPress)

/** False if somebody has changed it since it was read. */
export const replace = <Value extends object>(
  store: ReviewStore,
  { key, mark, value }: Kept<Value>,
  change: Partial<Value>
): Promise<boolean> => store.set(key, encode({ ...value, ...change }), mark)

/** Higher than any number that a project gives. */
const NOT_NUMBERED = 1_000_000_000

/** As the pages show them. */
export const shownComments = async (
  store: ReviewStore
): Promise<readonly Comment[]> =>
  (await commentsIn(store)).found.map(({ key, value }, index) => {
    const { state, reason, number, edition: _, ...comment } = value
    return {
      ...comment,
      id: number ?? NOT_NUMBERED + index,
      key: keyIn(key),
      waits:
        state === 'passed' || state === 'fetched'
          ? undefined
          : { is: state, reason },
    }
  })

/** What waits, and what became of the others that this edition offered. */
export const shownPresses = async (
  store: ReviewStore,
  edition: string | null
): Promise<readonly Pressing[]> =>
  (await pressesIn(store)).found.flatMap(({ value }) => {
    const { press, at, state, why } = value
    return state === 'waiting' || value.edition === edition
      ? [{ press, at, state, why }]
      : []
  })

/** A thumb and a choice have no words, and there is nothing to screen. */
const isWordless = ({ text }: Pick<Comment, 'text'>): boolean => text === ''
const MOST_IN_AN_HOUR = { words: 30, wordless: 120 }
const HOUR = 60 * 60 * 1000

/** Keeps what somebody writes. `edition` is the one that is shown now. */
export const takingInto = (
  store: ReviewStore,
  edition: string | null
): Taking => ({
  async add({ key, ...comment }, seen) {
    if (key === undefined) throw new Error('The comment has no key')
    const own = (await commentsIn(store)).found.filter(
      ({ value }) => value.by.id === comment.by.id
    )
    const entry = entryOf(key)
    if (own.some((one) => one.key === entry)) return 'kept'
    const wordless = isWordless(comment)
    const lately = own.filter(
      ({ value }) =>
        isWordless(value) === wordless &&
        Date.now() - Date.parse(value.at) < HOUR
    )
    const most = MOST_IN_AN_HOUR[wordless ? 'wordless' : 'words']
    if (lately.length >= most) return 'too many'
    const kept: KeptComment = {
      ...comment,
      ...{ edition: seen, state: wordless ? 'passed' : 'waiting' },
      ...{ reason: null, number: null },
    }
    if (await store.set(entry, encode(kept), null)) return 'kept'
    // Sent twice at the same moment, or the key is that of somebody else
    const there = await readEntry(store, entry, keptComment)
    return there?.value.by.id === comment.by.id ? 'kept' : 'taken'
  },
  async judge(key, passes) {
    const entry = await readEntry(store, entryOf(key), keptComment)
    // What the project has already cannot be taken back here
    if (!entry || entry.value.state === 'fetched') return false
    return replace(
      store,
      { key: entryOf(key), ...entry },
      { state: passes ? 'passed' : 'kept back' }
    )
  },
  async record({ words }, sent, opens) {
    const subject = subjectOf(sent.press)
    const waits = (await shownPresses(store, edition)).some(
      ({ press }) => subjectOf(press) === subject
    )
    const kept: KeptPress = {
      ...sent,
      ...{ edition, words, opens, at: new Date().toISOString() },
      ...{ state: 'waiting', why: null },
    }
    const key = `${KEYS.presses}${edition ?? ''}/${await hashOf(subject)}`
    return !waits && (await store.set(key, encode(kept), null))
  },
})
