import { describe, expect, it } from 'vitest'
import {
  approve,
  decide,
  lock,
  LOCKED,
  lockOf,
  mapEntry,
  openOf,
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
  work: Work = { here: null, made: {}, findings: {} }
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
      /Locked.*2027-01-02.*entry 4.*in the chat[^]*Cut paper/
    )
  })

  it('tells what is proposed from what is decided', () => {
    const text = status([
      ...[...LOCKED, propose('mast'), decide('mast', 5), propose('mast')],
      propose('oars'),
    ])
    const waiting = text.slice(text.indexOf('Waiting'), text.indexOf('Decided'))
    expect(waiting).toContain('mast')
    expect(waiting).toContain('oars')
    expect(text.slice(text.indexOf('Decided'))).toMatch(/mast.*Folded once/)
  })

  it('says what was opened and why, and that nothing of it holds', () => {
    const text = status([
      ...[...LOCKED, decide('mast', null)],
      { ...openOf('directions/Cut paper', 'directions/mast') },
    ])
    expect(text).toMatch(/Opened[^]*directions\/mast \(entry 6\): Yes, like/)
    expect(text).not.toContain('Decided:')
    expect(text).not.toContain('Locked since')
  })

  it('keeps showing what held, for examining against it, and what has changed', () => {
    const text = status([
      ...[...LOCKED, decide('mast', null)],
      openOf('directions/Cut paper'),
    ])
    expect(text).toMatch(
      /Held until it was opened \(entry 4.*\):\n- Cut paper\n/
    )
    expect(text).toMatch(/Decided before, and open now:\n- mast \(entry 5\)/)
    expect(text).toMatch(
      /Has to be examined because of:\n- entry 6, opened directions/
    )
    const calm = status([...LOCKED, decide('mast', null)])
    expect(calm).not.toMatch(/Held until|Decided before|examined/)
    const again = status([
      ...[...LOCKED, decide('mast', null)],
      ...[openOf('directions/Cut paper'), lock],
    ])
    expect(again).toMatch(/because of:\n- entry 7, locked [^\n]*\n\n/)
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
    const flag = { ...decide('flag', null), uses: [5] }
    expect(status([...LOCKED, exception, flag])).not.toContain(heading)
    const other = { ...checked, title: 'Two at a time' }
    expect(status([...LOCKED, exception], [other])).not.toContain(heading)
  })

  it('shows the map, after the lock and without empty neighborhoods', () => {
    const beats = ['Intro', 'Verse 1', 'Chorus 1', 'Last chorus'].map(
      (name) => ({ area: 'story', name }) as const
    )
    const all = (area: string, ...names: string[]) =>
      names.map((name) => `${area}/${name}`)
    const made = { file: 'v.mp4', after: 9 }
    const text = status(
      [
        ...LOCKED,
        mapEntry({ adds: beats }),
        {
          ...lockOf(
            ...all('story', 'Intro', 'Verse 1', 'Chorus 1', 'Last chorus'),
            ...all('storyboard', 'Intro', 'Verse 1', 'Chorus 1'),
            'renders/Intro'
          ),
          holds: [],
        },
        mapEntry({ adds: [{ area: 'directions', name: 'The storm' }] }),
      ],
      [checked],
      {
        ...{ here: 'renders/Chorus 1', findings: {} },
        made: { 'renders/Verse 1': made, 'storyboard/Last chorus': made },
      }
    )
    expect(text).toContain(`- Cut paper

The map:
- Design directions: 1 of 2 locked. To come: The storm (added later)
- Story: locked
- Storyboard: 3 of 4 locked. Made: Last chorus
- Renders: 1 of 4 locked. We are here: Chorus 1. Made: Verse 1. To come: Last chorus
`)
  })

  it('says what is due for each stop that was opened', () => {
    const names = ['A', 'B', 'C']
    const stops = names.flatMap((name) => [
      ...[`story/${name}`, `storyboard/${name}`, `renders/${name}`],
    ])
    const beats = names.map((name) => ({ area: 'story', name }) as const)
    const text = status(
      [
        ...[...LOCKED, mapEntry({ adds: beats }), lockOf(...stops)],
        ...[openOf('directions/Cut paper'), lock],
      ],
      [checked],
      {
        ...{ here: 'story/B', made: {} },
        findings: {
          'story/A': { about: 8, fits: true, why: 'No paper in it' },
          'story/B': { about: 8, fits: false, why: 'It is all paper' },
          'story/C': { about: 7, fits: true, why: 'As it was' },
        },
      }
    )
    expect(text).toContain(
      '- Story: 0 of 3 locked. We are here: B, has to change. To examine: C. Still fits: A\n'
    )
  })

  it('says what an entry did to the map, dropped before added', () => {
    const adds = [{ area: 'concept', name: 'Design brief' } as const]
    const first = mapEntry({ adds })
    const again = mapEntry({ adds, drops: ['concept/Design brief'] })
    expect(status([first, again])).toContain(
      'entry 2, the map: dropped concept/Design brief; added concept/Design brief'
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
