/** Entries for tests, about a paper boat. */
import type { Entry, NewEntry, RecordFile } from './entries'

const SAID = { heard: 'chat', words: 'Yes, like that.', why: null } as const

type Without<Whole, Keys extends PropertyKey> = Whole extends unknown
  ? Omit<Whole, Keys>
  : never

/** An entry without what all of them have. */
export type Body = Without<NewEntry, keyof typeof SAID>
export type BodyOf<Type extends Body['type']> = Extract<Body, { type: Type }>

export const said = (body: Body): NewEntry => ({ ...SAID, ...body })

const saved = (body: Body, index: number): Entry => ({
  ...said(body),
  id: index + 1,
  // One minute after the other
  at: `2027-01-02T10:${String(index).padStart(2, '0')}:00.000Z`,
})

export const recordOf = (
  bodies: readonly Body[],
  kind: RecordFile['kind'] = 'video'
): RecordFile => ({
  kind,
  open: false,
  agreements: {},
  entries: bodies.map(saved),
})

export const toDiscovery: Body = { type: 'stage', stage: 'discovery' }
export const toDirection: Body = { type: 'stage', stage: 'direction' }
export const lockOf = (...locks: string[]): BodyOf<'lock'> => ({
  type: 'lock',
  locks,
  holds: ['Cut paper'],
  version: 'aaaaaaaaaaaa',
})
export const openOf = (...opens: string[]): Body => ({ type: 'open', opens })
/** A look that can be locked, and its lock. */
export const paper: Body = {
  type: 'map',
  adds: [{ area: 'directions', name: 'Cut paper' }],
}
export const lock = lockOf('directions/Cut paper')
/** Four entries that lead to the making. */
export const LOCKED: readonly Body[] = [toDiscovery, toDirection, paper, lock]

export const propose = (element: string): BodyOf<'proposal'> => ({
  type: 'proposal',
  element,
  recommends: 'Folded once',
  asks: 'Folded once or twice?',
})

export const decide = (
  element: string,
  proposal: number | null
): BodyOf<'decision'> => ({
  type: 'decision',
  element,
  proposal,
  decided: 'Folded once',
  turnedDown: ['Folded twice'],
})

export const answer = (question: string, asked = 'Why?'): Body => ({
  type: 'answer',
  agreement: 'choruses-build',
  question,
  answer: 'The wind.',
  asked,
})

export const mapEntry = (parts: Omit<BodyOf<'map'>, 'type'>): Body => ({
  type: 'map',
  ...parts,
})

export const approve: Body = { type: 'approve', version: 'aaaaaaaaaaaa' }
