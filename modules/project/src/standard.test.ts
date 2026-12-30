import { describe, expect, it } from 'vitest'
import { GUARDS, type Policy } from './policy'
import { compareWithStandard, readStandard, type StandardSet } from './standard'

const standard = await readStandard()
const all = [...standard.process, ...standard.creative]

describe('readStandard', () => {
  it('has 12 for the process and 4 creative ones, which can all be read', () => {
    expect(standard.process).toHaveLength(12)
    expect(standard.creative).toHaveLength(4)
    for (const { policy } of standard.process)
      expect(policy.kind).toBe('process')
    for (const { policy } of standard.creative)
      expect(policy.kind).toBe('creative')
  })

  it('has the four guards exactly once, each in the one of its name', () => {
    const guarded = all.flatMap(({ policy }) => policy.guard ?? [])
    expect([...guarded].sort()).toEqual([...GUARDS].sort())
    for (const { policy } of all)
      if (policy.guard) expect(policy.guard).toBe(policy.name)
  })

  it('has the settings and questions of the design', () => {
    const named = new Map(all.map(({ policy }) => [policy.name, policy]))
    expect(named.get('keep-the-page-quiet')?.settings).toEqual({ rounds: 2 })
    expect(named.get('use-design-tools')?.stages).toEqual([
      'discovery',
      'direction',
      'making',
    ])
    expect(named.get('choruses-build')?.questions.map(({ id }) => id)).toEqual([
      'where',
      'carrier',
      'held-back',
    ])
  })

  it('says where each was taken from, and never the word policy', () => {
    for (const { policy, text } of all) {
      expect(policy.from).toBe(standard.version)
      expect(text).not.toMatch(/polic/i)
    }
  })
})

describe('compareWithStandard', () => {
  const own = all.map(({ policy }) => policy)
  const none = new Set<string>()
  /** The same set, one version later. */
  const later = (change: (policy: Policy) => Policy): StandardSet => {
    const next = ({ policy, text }: StandardSet['process'][number]) => ({
      policy: change({ ...policy, from: standard.version + 1 }),
      text,
    })
    return {
      version: standard.version + 1,
      process: standard.process.map(next),
      creative: standard.creative.map(next),
    }
  }

  it('finds nothing where nothing is newer', () => {
    expect(compareWithStandard(own, standard, none)).toEqual([])
    expect(
      compareWithStandard(
        own,
        later((policy) => policy),
        none
      )
    ).toEqual([])
  })

  it('finds what is different in a newer set, and what is no longer in it', () => {
    const set = later((policy) =>
      policy.name === 'work-goes-on' ? { ...policy, intent: 'Other.' } : policy
    )
    const shorter = {
      ...set,
      process: set.process.filter(
        ({ policy }) => policy.name !== 'yes-is-said'
      ),
    }
    expect(compareWithStandard(own, shorter, none)).toEqual([
      { name: 'work-goes-on', what: 'different' },
      { name: 'yes-is-said', what: 'gone' },
    ])
  })

  it('finds a new one, unless the project has left it out', () => {
    const fewer = own.filter(({ name }) => name !== 'work-goes-on')
    expect(compareWithStandard(fewer, standard, none)).toEqual([
      { name: 'work-goes-on', what: 'new' },
    ])
    const left = new Set(['work-goes-on'])
    expect(compareWithStandard(fewer, standard, left)).toEqual([])
  })

  it('offers no creative one as new, and leaves those of the project alone', () => {
    const process = standard.process.map(({ policy }) => policy)
    const [first] = standard.creative
    const bespoke = { ...first.policy, name: 'oars-rest', from: undefined }
    expect(compareWithStandard([...process, bespoke], standard, none)).toEqual(
      []
    )
  })
})
