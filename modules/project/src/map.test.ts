import { describe, expect, it } from 'vitest'
import {
  approve,
  LOCKED,
  mapEntry,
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
const stops = (...bodies: Body[]) => stateOf(recordOf(bodies), FILE).stops
const ids = (...bodies: Body[]) => stops(...bodies).map(stopId)
const adding = (bodies: readonly Body[], next: Body) => () =>
  checkOrder(stateOf(recordOf(bodies), FILE), said(next))

const beats = mapEntry({
  adds: [
    { area: 'story', name: 'Intro' },
    { area: 'story', name: 'Chorus 1' },
  ],
})
const design = (name: string) =>
  mapEntry({ adds: [{ area: 'directions', name }] })
const settle = (...settles: string[]) => mapEntry({ settles })
const drop = (...drops: string[]) => mapEntry({ drops })

describe('stops', () => {
  it('has none at the start', () => {
    expect(stops()).toEqual([])
  })

  it('gets a still and a render with each beat of the story', () => {
    expect(ids(beats)).toEqual([
      'story/Intro',
      'story/Chorus 1',
      'storyboard/Intro',
      'storyboard/Chorus 1',
      'renders/Intro',
      'renders/Chorus 1',
    ])
  })

  it('puts a beat before another one in all three', () => {
    const verse = {
      area: 'story',
      name: 'Verse 1',
      before: 'Chorus 1',
    } as const
    expect(ids(beats, mapEntry({ adds: [verse] }))).toEqual(
      ['story', 'storyboard', 'renders'].flatMap((area) =>
        ['Intro', 'Verse 1', 'Chorus 1'].map((name) => `${area}/${name}`)
      )
    )
  })

  it('puts a still at the end if the one that it should precede was dropped', () => {
    const verse = { area: 'story', name: 'Verse 1', before: 'Intro' } as const
    const all = ids(
      beats,
      drop('storyboard/Intro'),
      mapEntry({ adds: [verse] })
    )
    expect(all.slice(0, 5)).toEqual([
      ...['story/Verse 1', 'story/Intro', 'story/Chorus 1'],
      ...['storyboard/Chorus 1', 'storyboard/Verse 1'],
    ])
  })

  it('sorts by neighborhood, whatever came first', () => {
    const brief = mapEntry({
      adds: [{ area: 'concept', name: 'Design brief' }],
    })
    expect(ids(beats, brief)[0]).toBe('concept/Design brief')
  })

  it('adds a still alone, and then keeps it when a beat has its name', () => {
    const title = mapEntry({ adds: [{ area: 'storyboard', name: 'Title' }] })
    expect(ids(title)).toEqual(['storyboard/Title'])
    const beat = mapEntry({ adds: [{ area: 'story', name: 'Title' }] })
    expect(stops(title, settle('storyboard/Title'), beat)).toMatchObject([
      { area: 'story', settled: false },
      { area: 'storyboard', settled: true },
      { area: 'renders', settled: false },
    ])
  })

  it('drops the still and the render with a beat, settled or not', () => {
    const left = ['story/Chorus 1', 'storyboard/Chorus 1', 'renders/Chorus 1']
    const settled = settle('storyboard/Intro')
    expect(ids(beats, settled, drop('story/Intro'))).toEqual(left)
    expect(ids(beats, drop('story/Intro', 'renders/Intro'))).toEqual(left)
  })

  it('keeps the beat when only its still is dropped', () => {
    const all = ids(beats, drop('storyboard/Intro'))
    expect(all).toContain('story/Intro')
    expect(all).toContain('renders/Intro')
    expect(all).not.toContain('storyboard/Intro')
  })

  it('settles and reopens, also a stop that is new in the same entry', () => {
    const song = mapEntry({
      adds: [{ area: 'kickoff', name: 'The song' }],
      settles: ['kickoff/The song'],
    })
    expect(stops(song)).toMatchObject([{ settled: true }])
    const again = mapEntry({ reopens: ['kickoff/The song'] })
    expect(stops(song, again)).toMatchObject([{ settled: false }])
  })

  it('knows what was added after something was settled there', () => {
    const paper = design('Cut paper')
    const storm = design('The storm')
    const addedIn = (...bodies: Body[]) =>
      stops(...bodies).map(({ added }) => added)
    expect(addedIn(paper, storm)).toEqual([false, false])
    expect(addedIn(paper, settle('directions/Cut paper'), storm)).toEqual([
      false,
      true,
    ])
  })
})

describe('what the map refuses', () => {
  it.each<[string, Body, RegExp]>([
    [
      'a second stop of the same name',
      mapEntry({ adds: [{ area: 'story', name: 'Intro' }] }),
      /"Intro" is in the story already.*number/,
    ],
    [
      'a name with a slash',
      mapEntry({ adds: [{ area: 'story', name: 'Verse/Chorus' }] }),
      /must not have a "\/"/,
    ],
    [
      'a place before nothing',
      mapEntry({ adds: [{ area: 'story', name: 'X', before: 'Verse 9' }] }),
      /no "Verse 9"/,
    ],
    [
      'dropping what is not there',
      drop('renders/Verse 9'),
      /no stop "renders\/Verse 9"/,
    ],
    [
      'settling what is not there',
      settle('renders/Verse 9'),
      /no stop "renders\/Verse 9"/,
    ],
    [
      'settling twice',
      settle('story/Intro', 'story/Intro'),
      /is settled already/,
    ],
    [
      'reopening what is open',
      mapEntry({ reopens: ['story/Intro'] }),
      /is not settled/,
    ],
    ['an entry without anything', mapEntry({ adds: [] }), /changes nothing/],
  ])('refuses %s', (_, body, message) => {
    expect(adding([beats], body)).toThrow(message)
  })

  it('refuses it in a record that somebody wrote by hand', () => {
    expect(() => stops(drop('story/Intro'))).toThrow(`${FILE}, entry 1`)
  })

  it('is not possible at rest', () => {
    expect(adding([...LOCKED, approve], beats)).toThrow('at rest')
  })
})

describe('the map and the lock', () => {
  const paper = 'directions/Cut paper'
  const locked = [design('Cut paper'), settle(paper), ...LOCKED]

  it('keeps a settled design until people go back', () => {
    const message = /locked since entry 5.*go back first/
    expect(adding(locked, mapEntry({ reopens: [paper] }))).toThrow(message)
    expect(adding(locked, drop(paper))).toThrow(message)
    const back: Body = { type: 'go-back', to: 'direction', opens: [] }
    const reopen = mapEntry({ reopens: [paper] })
    expect(adding([...locked, back], reopen)).not.toThrow()
  })

  it('lets a design be new, and lets an open one be dropped', () => {
    expect(adding(locked, design('The storm'))).not.toThrow()
    const storm = [...locked, design('The storm')]
    expect(adding(storm, drop('directions/The storm'))).not.toThrow()
  })

  it('does not hold the story, the stills and the renders', () => {
    const settled = [beats, settle('story/Intro'), ...LOCKED]
    expect(adding(settled, drop('story/Intro'))).not.toThrow()
  })

  it('does not hold anything before the lock', () => {
    const open = [toDiscovery, toDirection, design('Cut paper'), settle(paper)]
    expect(adding(open, drop(paper))).not.toThrow()
  })
})
