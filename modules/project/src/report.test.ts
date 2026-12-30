import { describe, expect, it } from 'vitest'
import {
  approve,
  decide,
  LOCKED,
  mapEntry,
  propose,
  recordOf,
  type Body,
} from '@/entries.fakes'
import { fingerprint } from '@/policy'
import { policyOf } from '@/policy.fakes'
import { statusText } from '@/report'
import { stateOf } from '@/state'
import { mapOf, type Work } from '@/work'

const checked = policyOf({
  name: 'propose-elements',
  title: 'One at a time',
  guard: 'propose-elements',
})
const later = policyOf({ name: 'sails', stages: ['rest'], intent: undefined })
const status = (
  bodies: readonly Body[],
  policies = [checked],
  work: Work = { here: null, made: {} }
) => {
  const { entries } = recordOf(bodies)
  return statusText({
    name: 'boat',
    state: stateOf(recordOf(bodies), 'decisions.json'),
    entries,
    policies,
    map: mapOf(stateOf(recordOf(bodies), 'decisions.json').stops, work),
    gone: [],
  })
}

describe('statusText', () => {
  it('leaves empty parts out', () => {
    const text = status([], [])
    expect(text).toContain('kickoff')
    expect(text.split('\n').filter((line) => line.endsWith(':'))).toEqual([])
  })

  it('says what is locked, since when, and where it comes from', () => {
    expect(status(LOCKED)).toMatch(
      /Locked.*2027-01-02.*entry 3.*in the chat[^]*Cut paper/
    )
  })

  it('tells what is proposed from what is decided', () => {
    const text = status([
      ...[...LOCKED, propose('mast'), decide('mast', 4), propose('mast')],
      propose('oars'),
    ])
    const waiting = text.slice(text.indexOf('Waiting'), text.indexOf('Decided'))
    expect(waiting).toContain('mast')
    expect(waiting).toContain('oars')
    expect(text.slice(text.indexOf('Decided'))).toMatch(/mast.*Folded once/)
  })

  it('says what is open again, and of nothing open that it is decided', () => {
    const text = status([
      ...[...LOCKED, decide('mast', null)],
      { type: 'go-back', to: 'direction', opens: [4] },
    ])
    expect(text).toMatch(/Open again[^]*entry 4.*mast/)
    expect(text).not.toContain('Decided')
  })

  it('says which of the agreements are checked, and only of this stage', () => {
    const unchecked = policyOf({ name: 'oars-rest' })
    const text = status(LOCKED, [checked, unchecked, later])
    expect(text).toMatch(/propose-elements.*[^]*the tool checks this/)
    expect(text).toMatch(/oars-rest.*[^]*nobody checks this but you/)
    expect(text).not.toContain('sails')
  })

  it('claims no check for what only the review website would see', () => {
    const name = 'write-before-doing' as const
    const text = status(LOCKED, [policyOf({ name, guard: name })])
    expect(text).toContain('nobody checks this but you')
  })

  it('says when nobody gave a reason', () => {
    const text = status([...LOCKED, approve], [later])
    expect(text).toContain('Nobody gave a reason')
  })

  it('shows an exception until it is used', () => {
    const exception: Body = {
      ...{ type: 'exception', agreement: 'propose-elements' },
      ...{ case: 'The flag is clear', agreed: fingerprint(checked) },
      lets: { type: 'decision' },
    }
    const heading = 'Exceptions that still stand'
    expect(status([...LOCKED, exception])).toContain(heading)
    const flag = { ...decide('flag', null), uses: [4] }
    expect(status([...LOCKED, exception, flag])).not.toContain(heading)
    const other = { ...checked, title: 'Two at a time' }
    expect(status([...LOCKED, exception], [other])).not.toContain(heading)
  })

  it('shows the map, after the lock and without empty neighborhoods', () => {
    const designs = ['Cut paper', 'Ink'].map(
      (name) => ({ area: 'directions', name }) as const
    )
    const beats = ['Intro', 'Verse 1', 'Chorus 1', 'Last chorus'].map(
      (name) => ({ area: 'story', name }) as const
    )
    const all = (area: string, ...names: string[]) =>
      names.map((name) => `${area}/${name}`)
    const settles = [
      ...all('directions', 'Cut paper', 'Ink'),
      ...all('story', 'Intro', 'Verse 1', 'Chorus 1', 'Last chorus'),
      ...all('storyboard', 'Intro', 'Verse 1', 'Chorus 1'),
      'renders/Intro',
    ]
    const text = status(
      [
        ...LOCKED,
        mapEntry({ adds: [...designs, ...beats], settles }),
        mapEntry({ adds: [{ area: 'directions', name: 'The storm' }] }),
      ],
      [checked],
      {
        here: 'renders/Chorus 1',
        made: {
          'renders/Verse 1': 'v.mp4',
          'storyboard/Last chorus': 'l.webp',
        },
      }
    )
    expect(text).toContain(`- Cut paper

The map:
- Design directions: 2 of 3 settled. To come: The storm (added later)
- Story: settled
- Storyboard: 3 of 4 settled. Made: Last chorus
- Renders: 1 of 4 settled. Made: Verse 1. We are here: Chorus 1. To come: Last chorus
`)
  })

  it('says what an entry did to the map', () => {
    const adds = [{ area: 'concept', name: 'Design brief' }] as const
    const settles = ['concept/Design brief']
    expect(status([mapEntry({ adds: [...adds], settles })])).toContain(
      'entry 1, the map: added concept/Design brief; settled concept/Design brief'
    )
  })

  it('ends with the five newest entries', () => {
    const newest = status([
      ...[...LOCKED, propose('mast'), propose('oars'), propose('flag')],
    ])
    const last = newest.slice(newest.indexOf('Newest'))
    expect(last.match(/^- entry/gm)).toHaveLength(5)
    expect(last).toContain('flag')
    expect(last).not.toContain('entry 1,')
  })
})
