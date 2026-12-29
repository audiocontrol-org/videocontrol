import { describe, expect, it } from 'vitest'
import {
  answer,
  decide,
  lock,
  LOCKED,
  propose,
  recordOf,
  said,
  toDirection,
  toDiscovery,
  type Body,
  type BodyOf,
} from '@/entries.fakes'
import { judge, unanswered } from '@/guards'
import { checkOrder } from '@/order'
import { fingerprint, type Policy } from '@/policy'
import { policyOf } from '@/policy.fakes'
import { readStandard } from '@/standard'
import { stateOf } from '@/state'

const { process } = await readStandard()
const ALL = process.map(({ policy }) => policy)
const asking = policyOf({
  name: 'choruses-build',
  questions: [{ id: 'where', ask: 'Where is the climax?' }],
})

const stateAfter = (bodies: readonly Body[]) =>
  stateOf(recordOf(bodies), 'decisions.json')
const reasons = (
  bodies: readonly Body[],
  next: Body,
  policies: readonly Policy[] = ALL
) => judge(stateAfter(bodies), policies, said(next)).refusals

const FOUND = [toDiscovery, toDirection]
const BLIND_LOCK: BodyOf<'lock'> = {
  type: 'lock',
  settled: ['Paper'],
  version: null,
}

/** What each guard refuses, and a second one like it after the first. */
type Guarded = BodyOf<'lock' | 'decision' | 'proposal'>
const CASES: [string, readonly Body[], Guarded, Guarded][] = [
  ['lock-after-first-part', FOUND, BLIND_LOCK, BLIND_LOCK],
  ['propose-elements', LOCKED, decide('mast', null), decide('oars', null)],
  ['change-fits-stage', FOUND, propose('mast'), propose('oars')],
]

describe.each(CASES)('%s', (name, before, next, another) => {
  const policy = ALL.find((one) => one.name === name)
  if (!policy) throw new Error(`There is no ${name}`)
  const letThrough = (
    agreed: string,
    element?: string,
    agreement = name
  ): Body => ({
    ...{ type: 'exception', agreement, case: 'This once' },
    ...{ agreed, lets: { type: next.type, element } },
  })

  it('refuses, in words that say what to do', () => {
    const [refused, ...more] = reasons(before, next)
    expect(more).toEqual([])
    expect(refused.policy.name).toBe(name)
    expect(refused.reason).not.toMatch(/polic|guard/i)
  })

  it('refuses nothing once it is left out', () => {
    const others = ALL.filter((one) => one !== policy)
    expect(reasons(before, next, others)).toEqual([])
  })

  it('lets one through with an exception, and not a second', () => {
    const allowed = [...before, letThrough(fingerprint(policy))]
    const uses = [allowed.length]
    expect(judge(stateAfter(allowed), ALL, said(next))).toEqual({
      refusals: [],
      uses,
    })
    const going: Body[] =
      next.type === 'lock'
        ? [{ type: 'go-back', to: 'direction', opens: [] }]
        : []
    expect(
      reasons([...allowed, { ...next, uses }, ...going], another)
    ).toHaveLength(1)
  })

  it('uses no exception where none is needed, or one for something else', () => {
    const others = ALL.filter((one) => one !== policy)
    const allowed = stateAfter([...before, letThrough(fingerprint(policy))])
    expect(judge(allowed, others, said(next)).uses).toEqual([])
    const elsewhere = letThrough(fingerprint(policy), 'the shore')
    expect(reasons([...before, elsewhere], next)).toHaveLength(1)
    const other = policyOf({ name: 'yes-is-said' })
    const about = letThrough(fingerprint(other), undefined, other.name)
    expect(reasons([...before, about], next, [policy, other])).toHaveLength(1)
  })

  it('makes an unused exception void when the policy has changed', () => {
    expect(reasons([...before, letThrough('as it was')], next)).toHaveLength(1)
  })
})

describe('refusals', () => {
  it('says how to go on when something is proposed before the lock', () => {
    expect(reasons(FOUND, propose('mast'))[0].reason).toBe(
      'The direction is not locked yet. Settle it first, or go on in discovery.'
    )
  })

  it('refuses a lock while a question has no answer, and asks it', () => {
    const policies = [...ALL, asking]
    expect(reasons(FOUND, lock, policies)[0].reason).toContain(
      'Where is the climax?'
    )
    const answered = [...FOUND, answer('where', 'Where is the climax?')]
    expect(reasons(answered, lock, policies)).toEqual([])
  })

  it('needs no policy to keep a locked direction locked', () => {
    expect(() => checkOrder(stateAfter(LOCKED), said(lock))).toThrow('go back')
  })
})

describe('unanswered', () => {
  const ids = (...bodies: Body[]) =>
    unanswered(stateAfter([toDiscovery, toDirection, ...bodies]), [asking]).map(
      ({ question }) => question.id
    )

  it('asks until there is an answer', () => {
    expect(ids()).toEqual(['where'])
    expect(ids(answer('where', 'Where is\nthe climax?'))).toEqual([])
  })

  it('asks again when the words of a question have changed', () => {
    expect(ids(answer('where', 'Where is the end?'))).toEqual(['where'])
  })

  it('asks again when the answer was opened', () => {
    expect(
      ids(answer('where', 'Where is the climax?'), {
        type: 'go-back',
        to: 'discovery',
        opens: [3],
      })
    ).toEqual(['where'])
  })
})
