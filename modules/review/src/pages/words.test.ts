import type { Stop } from '@videocontrol/project'
import { describe, expect, it } from 'vitest'
import {
  areaLook,
  areaText,
  blocksOf,
  dayText,
  listText,
  someText,
  STATE_ORDER,
  STATES,
  stopText,
} from '@/pages/words'

const stop = (name: string, parts: Partial<Stop> = {}): Stop => ({
  ...{ id: `renders/${name}`, name, state: 'open', here: false },
  ...{ made: undefined, why: undefined, added: false },
  ...parts,
})
const [locked, open] = [stop('Intro', { state: 'locked' }), stop('Ending')]
const fits = stop('Verse 1', { state: 'fits' })
const here = stop('Chorus 1', { state: 'examine', here: true })
const added = stop('Storm', { state: 'made', added: true })

describe('the map', () => {
  it('says the most important thing about a neighborhood', () => {
    const say = (...stops: Stop[]) => areaText({ stops })
    expect(say()).toBe('')
    expect(say(locked)).toBe('Locked')
    expect(say(locked, open)).toBe('1 of 2 locked')
    expect(say(locked, added)).toBe('Added: Storm')
    expect(say(locked, added, fits)).toBe('1 open again')
    expect(say(fits, here)).toBe('Chorus 1, we are here')
  })

  it('says how far a stop is', () => {
    expect(stopText(fits)).toBe('Verse 1, open again, still fits')
    expect(stopText(open)).toBe('Ending, still to come')
  })

  it('draws a whole neighborhood as its most important stop', () => {
    const look = (...stops: Stop[]) => areaLook({ stops })
    expect(look(locked)).toBe('locked')
    expect(look(locked, open)).toBe('made')
    expect(look(open)).toBe('open')
    expect(look(locked, fits)).toBe('opened')
    expect(look(fits, here)).toBe('here')
  })
})

describe('the states of a scene', () => {
  it('each have words of their own', () => {
    expect([...STATE_ORDER].sort()).toEqual(Object.keys(STATES).sort())
    const labels = Object.values(STATES).map(({ label }) => label)
    expect(new Set(labels).size).toBe(labels.length)
  })
})

describe('blocksOf', () => {
  it('reads headings, lists and paragraphs', () => {
    expect(
      blocksOf(
        '---\nname: brief\n---\n# The brief\nA calm song.\nBrave at the end.\n\n- no faces\n- nothing\n  cute\n\n\n## Who\n\nRobin'
      )
    ).toEqual([
      { kind: 'heading', text: 'The brief' },
      { kind: 'text', text: 'A calm song.\nBrave at the end.' },
      { kind: 'list', items: ['no faces', 'nothing\n  cute'] },
      { kind: 'heading', text: 'Who' },
      { kind: 'text', text: 'Robin' },
    ])
  })

  it('leaves out a title that the page has already, and no other', () => {
    const [name, rest] = ['The story', '# Act 1\n\nThey fall.']
    expect(blocksOf(`---\na: b\n---\n# the story\n${rest}`, name)).toEqual(
      blocksOf(rest)
    )
    expect(blocksOf(rest, name)).toEqual(blocksOf(rest))
  })

  it('reads a table right below a line of text', () => {
    expect(blocksOf('In short:\n| A |\n| - |\n| b |')).toEqual([
      { kind: 'text', text: 'In short:' },
      { kind: 'table', head: ['A'], rows: [['b']] },
    ])
  })

  it('reads a table, and takes a line with a bar for what it is', () => {
    expect(
      blocksOf(
        '| Song | What |\n| --- | :-- |\n| Verse 1 | They fall |\n| Chorus | |\n\none | two'
      )
    ).toEqual([
      {
        kind: 'table',
        head: ['Song', 'What'],
        rows: [
          ['Verse 1', 'They fall'],
          ['Chorus', ''],
        ],
      },
      { kind: 'text', text: 'one | two' },
    ])
  })
})

it('names the same day everywhere', () => {
  const zone = process.env.TZ
  try {
    for (const TZ of ['America/Los_Angeles', 'Asia/Tokyo']) {
      process.env.TZ = TZ
      expect(dayText('2026-12-28')).toBe('28 December')
    }
  } finally {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  }
})

it('names three people at most', () => {
  expect(someText([])).toBe('')
  expect(someText(['You', 'Sam', 'Mika'])).toBe('You, Sam and Mika')
  // "Others" are more than one
  expect(someText(['You', 'Sam', 'Mika', 'Robin'])).toBe('You, Sam and others')
  expect(someText(['You', 'Sam', 'Mika', 'Robin', 'Ana'])).toBe(
    'You, Sam, Mika and others'
  )
})

it('lists names', () => {
  expect(listText(['Sam'])).toBe('Sam')
  expect(listText(['Sam', 'Mika', 'Robin'])).toBe('Sam, Mika and Robin')
})
