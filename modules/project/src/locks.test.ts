import { describe, expect, it } from 'vitest'
import {
  answer,
  approve,
  decide,
  lockOf,
  mapEntry,
  openOf,
  propose,
  recordOf,
  said,
  toDirection,
  toDiscovery,
  type Body,
} from '@/entries.fakes'
import { stopId } from '@/map'
import { checkOrder } from '@/order'
import { stateOf } from '@/state'

const FILE = 'agreements/decisions.json'
const after = (...bodies: Body[]) => stateOf(recordOf(bodies), FILE)
const adding = (bodies: readonly Body[], next: Body) => () =>
  checkOrder(after(...bodies), said(next))
const open = (...bodies: Body[]) =>
  after(...bodies)
    .stops.filter(({ locked }) => !locked)
    .map(stopId)

const PAPER = 'directions/Cut paper'
const scene = (name: string) =>
  ['story', 'storyboard', 'renders'].map((area) => `${area}/${name}`)
const INTRO = scene('Intro')
const STORM = scene('Storm')

/** Everything is locked with entry 4: a brief, a look and two scenes. */
const ALL: readonly Body[] = [
  toDiscovery,
  toDirection,
  mapEntry({
    adds: [
      { area: 'kickoff', name: 'Song' },
      { area: 'concept', name: 'Brief' },
      { area: 'discovery', name: 'Boats' },
      { area: 'directions', name: 'Cut paper' },
      { area: 'story', name: 'Intro' },
      { area: 'story', name: 'Storm' },
    ],
  }),
  lockOf(
    ...['kickoff/Song', 'concept/Brief', 'discovery/Boats', PAPER],
    ...[...INTRO, ...STORM]
  ),
]
const dark = mapEntry({
  adds: [{ area: 'directions', name: 'Dark sky', scenes: ['Storm'] }],
})
const DARK = 'directions/Dark sky'
/** The design for one scene is locked in entry 6, and the scene after it. */
const WITH_DARK = [...ALL, dark, lockOf(DARK), lockOf(...STORM)]

describe('opening', () => {
  it('opens only the still and the render with the story of a scene', () => {
    expect(open(...ALL)).toEqual([])
    expect(open(...ALL, openOf('story/Intro'))).toEqual(INTRO)
    expect(open(...ALL, openOf('storyboard/Intro'))).toEqual(INTRO.slice(1))
    expect(open(...ALL, openOf('renders/Intro'))).toEqual(['renders/Intro'])
  })

  it('opens every scene with the design language, and not what lies below it', () => {
    const opened = open(...ALL, openOf(PAPER))
    expect(opened).toHaveLength(7)
    expect(opened).toEqual(expect.arrayContaining([PAPER, ...INTRO, ...STORM]))
  })

  it('opens everything with the song, and only the boards with a board', () => {
    expect(open(...ALL, openOf('kickoff/Song'))).toHaveLength(10)
    expect(open(...ALL, openOf('discovery/Boats'))).toEqual(['discovery/Boats'])
  })

  it('opens only its scenes with a design that names some', () => {
    expect(open(...WITH_DARK)).toEqual([])
    expect(open(...WITH_DARK, openOf(DARK)).sort()).toEqual(
      [DARK, ...STORM].sort()
    )
  })

  it('opens a later design and an element with the design that they build on', () => {
    const bodies = [...WITH_DARK, propose('mast'), decide('mast', 8)]
    const opened = open(...bodies, openOf(PAPER))
    expect(opened).toContain(DARK)
    expect(opened).toContain('directions/mast')
  })

  it('reaches through designs in whatever order they stand on the map', () => {
    const design = (name: string, before: string, ...scenes: string[]) =>
      mapEntry({ adds: [{ area: 'directions', name, before, scenes }] })
    const [wind, calm] = ['directions/Wind', 'directions/Calm']
    const bodies = [
      ...[...ALL, dark, lockOf(DARK)],
      ...[design('Wind', 'Dark sky', 'Storm', 'Intro'), lockOf(wind)],
      ...[design('Calm', 'Wind', 'Intro'), lockOf(calm)],
    ]
    expect(open(...bodies, openOf(DARK))).toContain(calm)
  })

  it('does not hang one element on another, or on a design for one scene', () => {
    const bodies = [
      ...[...WITH_DARK, propose('mast'), decide('mast', 8)],
      ...[propose('oars'), decide('oars', 10)],
    ]
    expect(open(...bodies, openOf('directions/mast'))).not.toContain(
      'directions/oars'
    )
    const { stops } = after(...bodies)
    expect(stops.find(({ name }) => name === 'oars')?.on).toEqual([PAPER])
  })

  it('refuses what is not locked, or not there', () => {
    const opened = [...ALL, openOf('renders/Intro')]
    expect(adding(opened, openOf('renders/Intro'))).toThrow(/is not locked/)
    expect(adding(ALL, openOf('renders/Verse 9'))).toThrow(/no stop/)
  })

  it('takes up a video that rests', () => {
    const rests = [...ALL, approve]
    expect(after(...rests, openOf(PAPER)).stage).toBe('making')
    expect(adding(rests, lockOf(PAPER))).toThrow('at rest')
  })

  it('does not set the stage back', () => {
    expect(after(...ALL, openOf('concept/Brief')).stage).toBe('making')
  })
})

describe('locking', () => {
  it('goes from the bottom up, whatever the order in the entry', () => {
    const opened = [...ALL, openOf('story/Intro')]
    expect(open(...opened, lockOf(...[...INTRO].reverse()))).toEqual([])
  })

  it('refuses what builds on something open, and names it', () => {
    const opened = [...ALL, openOf(PAPER)]
    expect(adding(opened, lockOf('story/Intro'))).toThrow(
      /"story\/Intro" builds on "directions\/Cut paper", which is not locked/
    )
    expect(adding(opened, lockOf('renders/Intro'))).toThrow('storyboard/Intro')
  })

  it('refuses what is locked, and a design at a stage before the direction', () => {
    expect(adding(ALL, lockOf('renders/Intro'))).toThrow(/locked already/)
    const early = [
      toDiscovery,
      mapEntry({ adds: [{ area: 'directions', name: 'Cut paper' }] }),
    ]
    expect(adding(early, lockOf(PAPER))).toThrow(/stage "discovery"/)
  })

  it('wants to know what holds once a design is locked', () => {
    const opened = [...ALL, openOf(PAPER)]
    expect(adding(opened, { ...lockOf(PAPER), holds: [] })).toThrow('"holds"')
    const song = [...ALL, openOf('kickoff/Song')]
    const bare = { ...lockOf('kickoff/Song'), holds: [] }
    expect(adding(song, bare)).not.toThrow()
  })

  it('opens what stands on something new that was locked', () => {
    expect(open(...ALL, dark, lockOf(DARK))).toEqual(STORM)
    const newBrief = [...ALL, openOf(PAPER), lockOf(PAPER)]
    expect(after(...newBrief).stops.at(-1)?.causes).toEqual([5, 6])
  })

  it('opens nothing above what still fits, and keeps its words', () => {
    const opened = [...ALL, openOf(PAPER), lockOf(PAPER)]
    const fits: Body = {
      ...lockOf('story/Intro'),
      fits: { 'story/Intro': 'Nothing in it is about paper' },
    }
    const { stops } = after(...opened, fits)
    const find = (id: string) => stops.find((stop) => stopId(stop) === id)
    expect(find('story/Intro')).toMatchObject({ locked: true, terms: 4 })
    expect(find('storyboard/Intro')?.causes).toEqual([5, 6])
    const changed = after(...opened, lockOf('story/Intro')).stops
    expect(
      changed.find((stop) => stopId(stop) === 'storyboard/Intro')?.causes
    ).toEqual([5, 6, 7])
  })

  it('refuses an answer to what was answered, while the brief is locked', () => {
    const answered = [answer('where'), ...ALL]
    expect(adding(answered, answer('where'))).toThrow(/entry 1.*concept\/Brief/)
    expect(adding(answered, answer('carrier'))).not.toThrow()
    expect(adding(answered, answer('where', 'Where now?'))).not.toThrow()
    expect(
      adding([...answered, openOf('concept/Brief')], answer('where'))
    ).not.toThrow()
  })
})

describe('taking an opening back', () => {
  const back = (...locks: string[]): Body => ({
    ...lockOf(...locks),
    ...{ holds: [], unchanged: true },
  })

  it('locks everything as it was', () => {
    const all = after(...ALL, openOf(PAPER), back(PAPER)).stops
    expect(all).toEqual(after(...ALL).stops)
  })

  it('leaves open what another opening holds open', () => {
    const opened = [...ALL, openOf('story/Storm'), openOf(PAPER)]
    expect(open(...opened, back(PAPER)).sort()).toEqual([...STORM].sort())
    const two = [...ALL, openOf(PAPER, 'story/Intro')]
    expect(open(...two, back(PAPER))).toEqual(INTRO)
    expect(open(...two, back(PAPER, 'story/Intro'))).toEqual([])
  })

  it('keeps what a new design has opened, and locks nothing for the first time', () => {
    const verse = mapEntry({ adds: [{ area: 'story', name: 'Verse' }] })
    const bodies = [...ALL, dark, lockOf(DARK), verse]
    const before = after(...bodies).stops
    expect(after(...bodies, openOf(PAPER), back(PAPER)).stops).toEqual(before)
  })

  it('locks a design again that stands before the one it builds on', () => {
    const first = mapEntry({
      adds: [
        {
          ...{ area: 'directions', name: 'Dark sky', scenes: ['Storm'] },
          before: 'Cut paper',
        },
      ],
    })
    const bodies = [...ALL, first, lockOf(DARK), lockOf(...STORM)]
    expect(open(...bodies)).toEqual([])
    expect(open(...bodies, openOf(PAPER), back(PAPER))).toEqual([])
  })

  it('takes back one of two that were opened together, with all above it', () => {
    const both = [...ALL, openOf('story/Intro', 'story/Storm')]
    const one = [...both, back('story/Intro')]
    expect(open(...one)).toEqual(expect.not.arrayContaining(INTRO))
    expect(open(...one)).toHaveLength(3)
    expect(after(...one).stops.at(-1)?.causes).toEqual([5])
    const nested = [...ALL, openOf('storyboard/Storm', 'renders/Storm')]
    const { stops } = after(
      ...nested,
      back('renders/Storm', 'storyboard/Storm')
    )
    expect(stops).toEqual(after(...ALL).stops)
    expect(adding(nested, back('renders/Storm'))).toThrow(/cannot be as it was/)
  })

  it('does not mind a design that is only planned', () => {
    const bodies = [...ALL, dark, openOf('story/Storm'), back('story/Storm')]
    expect(open(...bodies)).toEqual([DARK])
  })

  it('refuses what was not opened itself, and what has changed below', () => {
    const opened = [...ALL, openOf(PAPER)]
    expect(adding(opened, back('story/Intro'))).toThrow(
      /not opened itself.*Examine it/
    )
    const deeper = [...ALL, openOf('story/Intro'), openOf(PAPER)]
    expect(adding(deeper, back('story/Intro'))).toThrow(
      /cannot be as it was.*Examine it/
    )
  })
})

describe('elements', () => {
  const PROPOSED = [...ALL, propose('mast')]
  const DECIDED = [...PROPOSED, decide('mast', 5)]
  const MAST = 'directions/mast'

  it('are on the map from their proposal on, and open nothing yet', () => {
    expect(open(...PROPOSED)).toEqual([MAST])
    expect(open(...DECIDED, propose('mast'))).toEqual(
      expect.not.arrayContaining([MAST])
    )
  })

  it('hold up no scene while they are only proposed', () => {
    const bodies = [...PROPOSED, openOf('story/Intro')]
    expect(adding(bodies, lockOf('story/Intro'))).not.toThrow()
    const opened = [...DECIDED, openOf(MAST)]
    expect(adding(opened, lockOf('story/Intro'))).toThrow(MAST)
  })

  it('open the scenes with a decision, the first time and every time', () => {
    expect(open(...DECIDED)).toHaveLength(6)
    const [first] = after(...DECIDED, propose('mast'), decide('mast', 7))
      .stops.filter(({ area }) => area === 'renders')
      .map(({ causes }) => causes)
    expect(first).toEqual([6, 8])
  })

  it('open nothing if the decision leaves things as they are', () => {
    const again = [...DECIDED, propose('mast')]
    const stays: Body = { ...decide('mast', 7), unchanged: true }
    expect(after(...again, stays).stops).toEqual(after(...again).stops)
    expect(after(...again, stays).elements.get('mast')).toMatchObject({
      ...{ decision: { id: 6 }, answered: 7 },
    })
    expect(adding(PROPOSED, { ...decide('mast', 5), unchanged: true })).toThrow(
      /Nothing was decided/
    )
  })

  it('can be decided anew without a proposal once they are open', () => {
    const next = decide('mast', 5)
    expect(adding(DECIDED, next)).toThrow(/new proposal/)
    expect(adding([...DECIDED, openOf(MAST)], next)).not.toThrow()
  })

  it('are for some scenes only, if the proposal says so', () => {
    const one = [
      ...ALL,
      { ...propose('mast'), scenes: ['Storm'] },
      decide('mast', 5),
    ]
    expect(open(...one)).toEqual(STORM)
    expect(adding(one, { ...propose('mast'), scenes: ['Intro'] })).toThrow(
      /on the map already/
    )
  })

  it('are locked by a decision and not by a lock, unless they still fit', () => {
    expect(adding(PROPOSED, lockOf(MAST))).toThrow(/"decision"/)
    const bare = { ...lockOf(MAST), holds: [] }
    expect(adding(PROPOSED, bare)).toThrow(/"decision"/)
    const opened = [...DECIDED, openOf(PAPER), lockOf(PAPER)]
    const fits: Body = { ...lockOf(MAST), holds: [], fits: { [MAST]: 'Paper' } }
    expect(adding(opened, fits)).not.toThrow()
    expect(
      after(...opened, fits).stops.find((one) => one.element)
    ).toMatchObject({ locked: true, terms: 6 })
  })

  it('are no other name for a design', () => {
    expect(adding(ALL, propose('Cut paper'))).toThrow(/no element/)
  })
})
