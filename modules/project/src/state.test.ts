import { describe, expect, it } from 'vitest'
import {
  answer,
  approve,
  decide,
  lock,
  LOCKED,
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

const goBack = (to: 'discovery' | 'direction' | 'making', ...opens: number[]) =>
  ({ type: 'go-back', to, opens }) as const
const respond = (proposal: number, by: string): Body => ({
  type: 'response',
  by,
  to: { proposal },
  answer: `${by} would fold it twice`,
})
const AT_REST = [...LOCKED, approve]
/** The mast is proposed in entry 4 and decided in entry 5. */
const DECIDED = [...LOCKED, propose('mast'), decide('mast', 4)]

describe('stages', () => {
  it('starts at kickoff', () => {
    expect(after().stage).toBe('kickoff')
  })

  it('goes to discovery, to direction, and with a lock to the making', () => {
    expect(after(toDiscovery).stage).toBe('discovery')
    expect(after(toDiscovery, toDirection).stage).toBe('direction')
    expect(after(...LOCKED)).toMatchObject({
      stage: 'making',
      lock: { id: 3 },
    })
  })

  it('rests once a version is approved, and can be taken up again', () => {
    expect(after(...AT_REST)).toMatchObject({
      stage: 'rest',
      approved: 'aaaaaaaaaaaa',
    })
    const again = after(...AT_REST, { type: 'stage', stage: 'making' })
    expect(again).toMatchObject({ stage: 'making', lock: { id: 3 } })
  })

  it.each<[string, readonly Body[], Body]>([
    ['direction before discovery', [], toDirection],
    ['discovery twice', [toDiscovery], toDiscovery],
    [
      'the making without a lock',
      [toDiscovery, toDirection],
      { type: 'stage', stage: 'making' },
    ],
    ['a lock in discovery', [toDiscovery], lock],
    ['an approval before the lock', [toDiscovery, toDirection], approve],
    ['a proposal at rest', AT_REST, propose('mast')],
    ['a decision at rest', AT_REST, decide('mast', null)],
    ['an answer at rest', AT_REST, answer('where')],
    ['an approval at rest', AT_REST, approve],
  ])('refuses %s', (_, bodies, next) => {
    expect(adding(bodies, next)).toThrow()
  })

  it('refuses a second lock without going back, and says how', () => {
    expect(adding(LOCKED, lock)).toThrow(/locked since entry 3.*go back/i)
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
      proposal: { id: 6 },
      decision: { id: 5 },
    })
  })

  it('does not let a response decide anything, also when two contradict each other', () => {
    const state = after(
      ...[...LOCKED, propose('mast')],
      ...[respond(4, 'Sam'), respond(4, 'Kim')]
    )
    expect(state.elements.get('mast')?.decision).toBeUndefined()
    expect(state.proposals.get(4)?.responses).toMatchObject([
      { by: 'Sam' },
      { by: 'Kim' },
    ])
  })

  it('keeps an answer to an older proposal with that proposal', () => {
    const { proposals } = after(
      ...[...LOCKED, propose('mast'), propose('mast'), respond(4, 'Sam')]
    )
    expect(proposals.get(4)?.responses).toHaveLength(1)
    expect(proposals.get(5)?.responses).toHaveLength(0)
  })

  it('refuses a response to something that is no proposal', () => {
    expect(adding(DECIDED, respond(5, 'Sam'))).toThrow('4')
  })

  it('refuses a decision on a proposal that has been replaced', () => {
    const bodies = [...LOCKED, propose('mast'), propose('mast')]
    expect(adding(bodies, decide('mast', 4))).toThrow('entry 5')
    expect(adding(bodies, decide('mast', null))).toThrow('entry 5')
    expect(adding(bodies, decide('mast', 5))).not.toThrow()
  })

  it('refuses a decision on a proposal for something else', () => {
    expect(adding([...LOCKED, propose('mast')], decide('oars', 4))).toThrow(
      'oars'
    )
  })

  it('refuses to decide again without a new proposal', () => {
    expect(adding(DECIDED, decide('mast', 4))).toThrow(/entry 5.*new proposal/)
  })
})

describe('going back', () => {
  it('loses the lock when it goes back to discovery, and keeps it from rest to making', () => {
    expect(after(...LOCKED, goBack('discovery'))).toMatchObject({
      stage: 'discovery',
      lock: undefined,
    })
    expect(after(...AT_REST, goBack('making'))).toMatchObject({
      stage: 'making',
      lock: { id: 3 },
    })
  })

  it('refuses to go back to a stage that comes later, or to the same', () => {
    expect(adding([toDiscovery], goBack('direction'))).toThrow('direction')
    expect(adding([toDiscovery], goBack('discovery'))).toThrow('discovery')
  })

  it('keeps an opened decision open until it is confirmed or replaced', () => {
    const opened = [...DECIDED, goBack('direction', 5)]
    expect(after(...opened).open).toEqual([5])
    expect(adding(opened, lock)).toThrow('5')
    const confirmed: Body = { type: 'confirm', confirms: 5 }
    expect(after(...opened, confirmed).open).toEqual([])
    expect(after(...opened, decide('mast', 4)).open).toEqual([])
    expect(adding([...opened, confirmed], lock)).not.toThrow()
  })

  it('opens an answer, which a new one replaces', () => {
    const opened = [toDiscovery, toDirection, answer('where')]
    const back = [...opened, goBack('discovery', 3)]
    expect(after(...back).open).toEqual([3])
    expect(after(...back, answer('carrier')).open).toEqual([3])
    expect(after(...back, answer('where')).open).toEqual([])
  })

  it('says which numbers can be opened when one does not exist', () => {
    expect(adding(DECIDED, goBack('direction', 9))).toThrow(/9.*only 5/)
    expect(adding(LOCKED, goBack('direction', 9))).toThrow('nothing')
  })

  it('refuses to confirm what is not open', () => {
    expect(adding(DECIDED, { type: 'confirm', confirms: 5 })).toThrow('5')
  })
})

describe('exceptions', () => {
  const letThrough = (element?: string): Body => ({
    type: 'exception',
    agreement: 'propose-elements',
    case: 'The oars are clear',
    agreed: 'f',
    lets: { type: 'decision', element },
  })
  const used = (...bodies: Body[]) =>
    after(...LOCKED, ...bodies).exceptions.map((exception) => exception.used)

  it('uses one up with the entry that it lets through, and not with one about another element', () => {
    expect(used(letThrough('oars'))).toEqual([false])
    expect(used(letThrough('oars'), decide('mast', null))).toEqual([false])
    expect(used(letThrough('oars'), decide('oars', null))).toEqual([true])
    expect(used(letThrough(), decide('mast', null))).toEqual([true])
  })

  it('uses only one of two for the same', () => {
    expect(used(letThrough(), letThrough(), decide('mast', null))).toEqual([
      true,
      false,
    ])
  })
})

describe('reading a record', () => {
  it('refuses one with an approval before the lock, and names the entry', () => {
    expect(() => after(toDiscovery, approve)).toThrow(`${FILE}, entry 2`)
  })

  it('allows only changes to the project in the record of a project', () => {
    const change = (where: 'project' | 'video'): Body => ({
      type: 'change',
      agreement: 'yes-is-said',
      in: where,
      before: 'a',
      after: null,
    })
    const read = (body: Body, kind: 'project' | 'video') => () =>
      stateOf(recordOf([body], kind), FILE)
    expect(read(change('project'), 'project')).not.toThrow()
    expect(read(change('video'), 'project')).toThrow('entry 1')
    expect(read(change('project'), 'video')).toThrow('entry 1')
    expect(read(toDiscovery, 'project')).toThrow('entry 1')
  })
})
