import { describe, expect, it } from 'vitest'
import {
  approve,
  LOCKED,
  lockOf,
  mapEntry,
  openOf,
  recordOf,
  said,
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
    expect(stops(title, lockOf('storyboard/Title'), beat)).toMatchObject([
      { area: 'story', locked: false },
      { area: 'storyboard', locked: true },
      { area: 'renders', locked: false },
    ])
  })

  it('drops the still and the render with a beat', () => {
    const left = ['story/Chorus 1', 'storyboard/Chorus 1', 'renders/Chorus 1']
    expect(ids(beats, drop('story/Intro'))).toEqual(left)
    expect(ids(beats, drop('story/Intro', 'renders/Intro'))).toEqual(left)
  })

  it('keeps the beat when only its still is dropped', () => {
    const all = ids(beats, drop('storyboard/Intro'))
    expect(all).toContain('story/Intro')
    expect(all).toContain('renders/Intro')
    expect(all).not.toContain('storyboard/Intro')
  })

  it('knows what was added after something was locked there', () => {
    const paper = design('Cut paper')
    const storm = design('The storm')
    const addedIn = (...bodies: Body[]) =>
      stops(...bodies).map(({ added }) => added)
    expect(addedIn(paper, storm)).toEqual([false, false])
    expect(addedIn(...LOCKED, storm)).toEqual([false, true])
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

describe('the map and the locks', () => {
  const intro = ['story/Intro', 'storyboard/Intro', 'renders/Intro']
  const locked = [beats, lockOf(...intro)]

  it('drops nothing that is locked, also with a beat', () => {
    const still = [beats, lockOf('story/Intro', 'storyboard/Intro')]
    expect(adding(still, drop('storyboard/Intro'))).toThrow(/open it first/)
    const open = openOf('story/Intro')
    expect(adding([...locked, open], drop('story/Intro'))).not.toThrow()
    expect(adding(locked, drop('story/Intro'))).toThrow(
      /"story\/Intro" is locked.*open it first/
    )
    const alone = mapEntry({ adds: [{ area: 'storyboard', name: 'Title' }] })
    const title = mapEntry({ adds: [{ area: 'story', name: 'Title' }] })
    const above = [alone, lockOf('storyboard/Title'), title]
    expect(adding(above, drop('story/Title'))).toThrow('"storyboard/Title"')
  })

  it('names the scenes of a design, which must be there', () => {
    const storm = (area: 'directions' | 'story', ...scenes: string[]) =>
      mapEntry({ adds: [{ area, name: 'The storm', scenes }] })
    expect(stops(beats, storm('directions', 'Intro'))[0].scenes).toEqual([
      'Intro',
    ])
    expect(adding([beats], storm('directions', 'Verse 9'))).toThrow(
      /no scene "Verse 9"/
    )
    expect(adding([beats], storm('story', 'Intro'))).toThrow(/Only a design/)
  })

  it('forgets a dropped design that another one was built on', () => {
    const [name, ink] = ['directions/Cut paper', 'directions/Ink']
    const bodies = [...LOCKED, design('Ink'), lockOf(ink), openOf(name)]
    expect(stops(...bodies)[1].on).toEqual([name])
    const again = [...bodies, drop(name), design('Cut paper')]
    expect(stops(...again).map(({ on }) => on)).toEqual([[], []])
  })
})
