import { describe, expect, it } from 'vitest'
import {
  answer,
  approve,
  decide,
  lock,
  LOCKED,
  lockOf,
  mapEntry,
  paper,
  propose,
  recordOf,
  said,
  toDirection,
  toDiscovery,
  type Body,
} from '@/entries.fakes'
import { checkOrder } from '@/order'
import { stateOf } from '@/state'

const FILE = 'agreements/decisions.json'
const after = (...bodies: Body[]) => stateOf(recordOf(bodies), FILE)
const adding = (bodies: readonly Body[], next: Body) => () =>
  checkOrder(after(...bodies), said(next))

const respond = (proposal: number, by: string): Body => ({
  type: 'response',
  by,
  to: { proposal },
  answer: `${by} would fold it twice`,
})
const AT_REST = [...LOCKED, approve]
/** The mast is proposed in entry 5 and decided in entry 6. */
const DECIDED = [...LOCKED, propose('mast'), decide('mast', 5)]

describe('stages', () => {
  it('starts at kickoff', () => {
    expect(after().stage).toBe('kickoff')
  })

  it('goes to discovery, to direction, and with a lock to the making', () => {
    expect(after(toDiscovery).stage).toBe('discovery')
    expect(after(toDiscovery, toDirection).stage).toBe('direction')
    expect(after(...LOCKED)).toMatchObject({
      stage: 'making',
      stops: [{ locked: true, terms: 4 }],
    })
  })

  it('stays where it is with a lock on something else', () => {
    const song = mapEntry({ adds: [{ area: 'kickoff', name: 'Song' }] })
    const bodies = [toDiscovery, toDirection, song, lockOf('kickoff/Song')]
    expect(after(...bodies).stage).toBe('direction')
  })

  it('rests once a version is approved, and can be taken up again', () => {
    expect(after(...AT_REST)).toMatchObject({
      stage: 'rest',
      approved: 'aaaaaaaaaaaa',
    })
    const again = after(...AT_REST, { type: 'stage', stage: 'making' })
    expect(again.stage).toBe('making')
  })

  it.each<[string, readonly Body[], Body]>([
    ['direction before discovery', [], toDirection],
    ['discovery twice', [toDiscovery], toDiscovery],
    [
      'the making without a lock',
      [toDiscovery, toDirection],
      { type: 'stage', stage: 'making' },
    ],
    ['a lock of a design in discovery', [toDiscovery, paper], lock],
    ['an approval before the lock', [toDiscovery, toDirection], approve],
    ['a proposal at rest', AT_REST, propose('mast')],
    ['a decision at rest', AT_REST, decide('mast', null)],
    ['an answer at rest', AT_REST, answer('where')],
    ['an approval at rest', AT_REST, approve],
  ])('refuses %s', (_, bodies, next) => {
    expect(adding(bodies, next)).toThrow()
  })

  it('allows a change and an exception at any stage', () => {
    const change: Body = {
      type: 'change',
      agreement: 'yes-is-said',
      in: 'video',
      before: null,
      after: null,
    }
    const exception: Body = {
      type: 'exception',
      agreement: 'yes-is-said',
      case: 'The title',
      agreed: 'f',
    }
    for (const bodies of [[], LOCKED, AT_REST]) {
      expect(adding(bodies, change)).not.toThrow()
      expect(adding(bodies, exception)).not.toThrow()
    }
  })

  it('refuses what is said to come from the review website', () => {
    const entry = { ...said(toDiscovery), heard: 'review' as const }
    expect(() => checkOrder(after(), entry)).toThrow('review')
  })
})

describe('elements', () => {
  const mast = (...bodies: Body[]) => after(...bodies).elements.get('mast')

  it('keeps a decision while a new proposal for the same element waits', () => {
    expect(mast(...DECIDED, propose('mast'))).toMatchObject({
      proposal: { id: 7 },
      decision: { id: 6 },
    })
  })

  it('does not let a response decide anything, also when two contradict each other', () => {
    const state = after(
      ...[...LOCKED, propose('mast')],
      ...[respond(5, 'Sam'), respond(5, 'Kim')]
    )
    expect(state.elements.get('mast')?.decision).toBeUndefined()
    expect(state.proposals.get(5)?.responses).toMatchObject([
      { by: 'Sam' },
      { by: 'Kim' },
    ])
  })

  it('keeps an answer to an older proposal with that proposal', () => {
    const { proposals } = after(
      ...[...LOCKED, propose('mast'), propose('mast'), respond(5, 'Sam')]
    )
    expect(proposals.get(5)?.responses).toHaveLength(1)
    expect(proposals.get(6)?.responses).toHaveLength(0)
  })

  it('refuses a response to something that is no proposal', () => {
    expect(adding(DECIDED, respond(6, 'Sam'))).toThrow('5')
  })

  it('refuses a decision on a proposal that has been replaced', () => {
    const bodies = [...LOCKED, propose('mast'), propose('mast')]
    expect(adding(bodies, decide('mast', 5))).toThrow('entry 6')
    expect(adding(bodies, decide('mast', null))).toThrow('entry 6')
    expect(adding(bodies, decide('mast', 6))).not.toThrow()
  })

  it('refuses a decision on a proposal for something else', () => {
    expect(adding([...LOCKED, propose('mast')], decide('oars', 5))).toThrow(
      'oars'
    )
  })

  it('refuses to decide again without a new proposal', () => {
    expect(adding(DECIDED, decide('mast', 5))).toThrow(/entry 6.*new proposal/)
  })
})

describe('exceptions', () => {
  const letThrough: Body = {
    ...{ type: 'exception', agreement: 'propose-elements' },
    ...{ case: 'The oars are clear', agreed: 'f' },
    lets: { type: 'decision' },
  }
  const used = (...bodies: Body[]) =>
    after(...LOCKED, ...bodies).exceptions.map((exception) => exception.used)

  it('uses up the one that an entry names, and no other', () => {
    const next = decide('oars', null)
    expect(used(letThrough, letThrough, next)).toEqual([false, false])
    const naming = { ...next, uses: [6] }
    expect(used(letThrough, letThrough, naming)).toEqual([false, true])
  })
})
