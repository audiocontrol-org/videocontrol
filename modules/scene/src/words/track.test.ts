import { describe, expect, it, vi } from 'vitest'
import { createTrack, type PlacedLetter, type Track } from './track'
import { parseWordList, type Word } from './wordList'

const word = (text: string, start: number, end: number, line: number) => ({
  text,
  start,
  end,
  line,
})

const WORDS: Word[] = [
  word('blorp', 2, 2.5, 0),
  word('zin', 2.6, 3, 0),
  word('quaff', 3.1, 3.8, 0),
  word('blorp', 4.6, 5, 1),
  word('mib', 5.1, 5.4, 1),
  word('drox', 5.5, 6.3, 1),
  word('fen', 9, 9.5, 2),
  word('gluvvet', 9.6, 10.6, 2),
]
const CENTER = 600

/** 10 units a letter. */
const measure = (text: string) => 10 * text.length
const trackOf = (words: readonly Word[], spacing = 0) =>
  createTrack(words, { size: 20, spacing, measure })

/** The middle of each word at its start, from its first and last letter. */
function middle(letters: readonly PlacedLetter[], of: Word): number {
  const own = letters.filter((letter) => letter.word === of)
  return (own[0].x + own[own.length - 1].x) / 2
}

const placeOfFirst = (track: Track, time: number) =>
  track.lettersAt(time, CENTER)[0].x

/** How fast the line moves to the left. */
const speedAt = (track: Track, time: number) =>
  (placeOfFirst(track, time) - placeOfFirst(track, time + 0.01)) / 0.01

describe('createTrack', () => {
  const track = trackOf(WORDS)

  it('has each word near the middle when it is sung', () => {
    for (const sung of WORDS) {
      const letters = track.lettersAt(sung.start + 0.12, CENTER)
      expect(Math.abs(middle(letters, sung) - CENTER)).toBeLessThan(50)
    }
  })

  it('never moves the line to the right', () => {
    let before = Infinity
    for (let time = -20; time < 40; time += 1 / 120) {
      const x = placeOfFirst(track, time)
      expect(x).toBeLessThanOrEqual(before)
      before = x
    }
  })

  it('gives the same for a time in any order of calls', () => {
    const times = [-500, 2, 9.7, 4.4, 1000, 3]
    const forward = times.map((time) => track.lettersAt(time, CENTER))
    const backward = [...times]
      .reverse()
      .map((time) => trackOf(WORDS).lettersAt(time, CENTER))

    expect(backward.reverse()).toEqual(forward)
    expect(times.map((time) => track.lettersAt(time, CENTER))).toEqual(forward)
  })

  it('gives equal words their own times', () => {
    const own = track
      .lettersAt(0, CENTER)
      .filter((letter) => letter.word.text === 'blorp')

    expect(own.map((letter) => letter.word.start)).toEqual([
      2, 2, 2, 2, 2, 4.6, 4.6, 4.6, 4.6, 4.6,
    ])
    expect(own[0].word).toBe(WORDS[0])
    expect(own[5].word).toBe(WORDS[3])
  })

  it('moves all letters with the center', () => {
    const at = track.lettersAt(3, CENTER)
    const moved = track.lettersAt(3, CENTER + 70)

    expect(moved.map((letter, i) => letter.x - at[i].x)).toEqual(
      at.map(() => expect.closeTo(70, 9))
    )
  })

  it('draws a kerned pair closer and leaves the letters after it', () => {
    // The pair "AV" sits 4 units closer together
    const kerned = (text: string) =>
      10 * text.length - (text.includes('AV') ? 4 : 0)
    const letters = createTrack([word('AVoi', 1, 2, 0)], {
      size: 20,
      spacing: 2,
      measure: kerned,
    }).lettersAt(0, CENTER)

    expect(letters.map((letter) => letter.text)).toEqual(['A', 'V', 'o', 'i'])
    // Each letter is 10 wide and ends where the text up to it ends: "AV" at 16,
    // "AVo" at 26 and "AVoi" at 36, each with 2 for every letter before it
    expect(letters.map((letter) => letter.x - letters[0].x)).toEqual(
      [0, 8, 20, 32].map((x) => expect.closeTo(x, 9))
    )
  })

  it('gives a decomposed accent no place or spacing of its own', () => {
    // An "e" with its accent after it, which is drawn 10 units wide
    const accented = 'e\u0301'
    const letters = createTrack([word(`${accented}x`, 1, 2, 0)], {
      size: 20,
      spacing: 2,
      measure: (text) => 10 * text.replaceAll('\u0301', '').length,
    }).lettersAt(0, CENTER)

    expect(letters.map((letter) => letter.text)).toEqual([accented, 'x'])
    expect(letters[1].x - letters[0].x).toBeCloseTo(12, 9)
  })

  it('counts an accented letter once in the width of a line', () => {
    const spaced = (text: string) => trackOf([word(text, 1, 2, 0)], 5).speed

    // Two letters of 10 units and two spacings, in one second
    expect(spaced('e\u0301x')).toBeCloseTo(measure('e\u0301x') + 2 * 5, 9)
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses a width of %d for a word, and names the word',
    (width) => {
      const made = () =>
        createTrack(WORDS, {
          size: 20,
          spacing: 0,
          measure: (text) => (text === 'zin' ? width : measure(text)),
        })

      expect(made).toThrow('width of word 2 ("zin")')
    }
  )

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses a width of %d for a part of a line',
    (width) => {
      const made = () =>
        createTrack(WORDS, {
          size: 20,
          spacing: 0,
          measure: (text) => (text === 'blorp ' ? width : measure(text)),
        })

      expect(made).toThrow('width of the text "blorp "')
    }
  )

  it.each<[string, Partial<Word>]>([
    ['start', { start: Number.NaN }],
    ['end', { end: Number.POSITIVE_INFINITY }],
    ['line', { line: Number.NaN }],
    ['line', { line: 0.5 }],
  ])('refuses a %s that is no good, as parseWordList does', (field, change) => {
    const words = [WORDS[0], { ...WORDS[1], ...change }]
    const message = `The ${field} of word 2 ("zin") must be`

    expect(() => trackOf(words)).toThrow(message)
    expect(() => parseWordList(words)).toThrow(message)
  })

  it('takes the median over the lines as its speed', () => {
    // Widths 150, 140 and 110 units in 1.8, 1.7 and 1.6 seconds
    expect(track.speed).toBeCloseTo(140 / 1.7, 9)
    // With two lines it is the mean of both
    expect(trackOf(WORDS.slice(0, 6)).speed).toBeCloseTo(
      (150 / 1.8 + 140 / 1.7) / 2,
      9
    )
  })

  it('makes the space between lines as long as the pause', () => {
    const letters = track.lettersAt(0, CENTER)
    const startOf = (of: Word) =>
      letters.filter((letter) => letter.word === of)[0].x
    const { speed } = track

    // Widths of 150 and 140 units, then pauses of 0.8 and 2.7 seconds
    expect(startOf(WORDS[3]) - startOf(WORDS[0])).toBeCloseTo(
      150 + speed * 0.8,
      9
    )
    expect(startOf(WORDS[6]) - startOf(WORDS[3])).toBeCloseTo(
      140 + speed * 2.7,
      9
    )
  })

  it('leaves 1.3 letter sizes after a line when the pause is short', () => {
    const letters = trackOf([
      word('blorp', 1, 2, 0),
      word('zin', 2.01, 3, 1),
    ]).lettersAt(0, CENTER)

    expect(letters[5].x - letters[0].x).toBeCloseTo(50 + 1.3 * 20, 9)
  })

  it.each([
    ['long before the first word', -5000],
    ['just past the reach of the smoothing', 0.8],
    ['just after the last word', 11.1],
    ['long after the last word', 5000],
  ])('goes on at 0.8 times its speed %s', (_name, time) => {
    expect(speedAt(track, time)).toBeCloseTo(0.8 * track.speed, 6)
  })

  it('smooths with a normal curve 0.42 seconds wide', () => {
    // The speed changes once around 2.12, from the drift to the way to "zin"
    const made = trackOf([word('blorp', 2, 2.5, 0), word('zin', 8, 8.5, 0)])
    const drift = 0.8 * made.speed
    const way = 50 / 6
    const changed = (time: number) =>
      (speedAt(made, time - 0.005) - drift) / (way - drift)

    expect(changed(2.12 - 0.42)).toBeCloseTo(0.16, 2)
    expect(changed(2.12)).toBeCloseTo(0.5, 2)
    expect(changed(2.12 + 0.42)).toBeCloseTo(0.84, 2)
  })

  it('turns smoothly from one speed to the next', () => {
    let before = speedAt(track, -2)
    for (let time = -2; time < 15; time += 0.01) {
      const speed = speedAt(track, time)
      expect(Math.abs(speed - before)).toBeLessThan(4)
      before = speed
    }
  })

  it('works with one word', () => {
    const one = trackOf([word('blorp', 2, 2.5, 0)])

    expect(one.speed).toBeCloseTo(100, 9)
    expect(
      middle(one.lettersAt(2.12, CENTER), one.lettersAt(2.12, 0)[0].word)
    ).toBeCloseTo(CENTER, 0)
    expect(speedAt(one, 2.1)).toBeCloseTo(80, 6)
  })

  it('measures nothing when it looks a time up', () => {
    const spy = vi.fn(measure)
    const made = createTrack(WORDS, { size: 20, spacing: 0, measure: spy })
    spy.mockClear()
    made.lettersAt(3, CENTER)

    expect(spy).not.toHaveBeenCalled()
  })

  it.each<[string, () => unknown, string]>([
    ['no words', () => trackOf([]), 'word list is empty'],
    [
      'words out of order',
      () => trackOf([WORDS[1], WORDS[0]]),
      'starts before',
    ],
    [
      'a size of 0',
      () => createTrack(WORDS, { size: 0, spacing: 0, measure }),
      'letter size',
    ],
    ['a spacing below 0', () => trackOf(WORDS, -1), 'spacing'],
    ['an endless time', () => track.lettersAt(Infinity, 0), 'time'],
    ['a center that is no number', () => track.lettersAt(0, NaN), 'center'],
  ])('refuses %s', (_name, call, message) => {
    expect(call).toThrow(message)
  })
})
