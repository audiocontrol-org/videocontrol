/**
 * The words on one long line that passes from right to left, so that each word
 * is near the middle when it is sung. The rules and numbers are those of the
 * prototype that the owner approved.
 */
import { aboveZero, atLeastZero, finite } from '../check'
import { normalWeights } from '../normalWeights'
import { characters } from './characters'
import { checkWordOrder, named, type Word } from './wordList'

/** A letter on the line. X is its middle. */
export interface PlacedLetter {
  text: string
  x: number
  word: Word
}

export interface Track {
  /** All letters at a time, with the sung place at centerX. */
  lettersAt(time: number, centerX: number): PlacedLetter[]
  /** How fast the lines pass when each fills the time that it is sung. */
  readonly speed: number
}

export interface TrackOptions {
  /** The letter size. */
  size: number
  /** Extra space after each letter. */
  spacing: number
  /** The width of a text at the letter size, with its kerning. */
  measure: (text: string) => number
}

/** A word is in the middle this long after its start. */
const IN_MIDDLE = 0.12
/** The least space after a line, in letter sizes. */
const LINE_GAP = 1.3
/** The share of the speed before the first and after the last word. */
const DRIFT = 0.8
/** The line follows the voice without jerks: a normal curve of this width. */
const SMOOTHING = 0.42
const STEP = 0.02
/** Steps to each side that the smoothing looks at. */
const REACH = 60

/** A word has to be at x at this time. */
interface Mark {
  time: number
  x: number
}

interface Line {
  words: Word[]
  text: string
  width: number
}

function linesOf(words: readonly Word[], options: TrackOptions): Line[] {
  const groups: Word[][] = []
  words.forEach((word, i) => {
    if (i === 0 || word.line !== words[i - 1].line) groups.push([])
    groups[groups.length - 1].push(word)
  })
  return groups.map((group) => {
    const text = group.map((word) => word.text).join(' ')
    const gaps = characters(text).length * options.spacing
    return { words: group, text, width: options.measure(text) + gaps }
  })
}

const startOf = (line: Line) => line.words[0].start
const endOf = (line: Line) => line.words[line.words.length - 1].end

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const half = (sorted.length - 1) / 2
  return (sorted[Math.floor(half)] + sorted[Math.ceil(half)]) / 2
}

function layOut(
  speed: number,
  lines: Line[],
  { size, spacing, measure }: TrackOptions
): { letters: PlacedLetter[]; marks: Mark[] } {
  const letters: PlacedLetter[] = []
  const marks: Mark[] = []
  let lineX = 0
  lines.forEach((line, i) => {
    const whole = characters(line.text)
    const upTo = (k: number) => measure(whole.slice(0, k).join(''))
    let k = 0
    for (const word of line.words) {
      marks.push({
        time: word.start + IN_MIDDLE,
        x: lineX + upTo(k) + k * spacing + measure(word.text) / 2,
      })
      for (const text of characters(word.text)) {
        // A letter ends where the text up to and including it ends, so that
        // its kerning with the letter before it counts
        const middle = upTo(k + 1) - measure(text) / 2
        letters.push({ text, x: lineX + middle + k * spacing, word })
        k++
      }
      k++
    }
    const next = lines[i + 1]
    if (next === undefined) return
    // The space between lines is as long as the pause that the singer makes
    const pause = startOf(next) - endOf(line)
    lineX += Math.max(line.width + LINE_GAP * size, line.width + speed * pause)
  })
  return { letters, marks }
}

/**
 * Measure, but a width that would draw a wrong picture in silence is an error.
 * A word must have a width, and a part of a line may have none.
 */
function checkedMeasure(
  words: readonly Word[],
  measure: TrackOptions['measure']
): TrackOptions['measure'] {
  words.forEach((word, i) => {
    aboveZero(measure(word.text), `width of ${named(i + 1, word.text)}`)
  })
  return (text) => {
    const width = measure(text)
    atLeastZero(width, `width of the text "${text}"`)
    return width
  }
}

/** Straight from mark to mark, and at a steady speed outside of them. */
function straight(marks: Mark[], speed: number, time: number): number {
  const first = marks[0]
  const last = marks[marks.length - 1]
  if (time <= first.time) return first.x + (time - first.time) * speed * DRIFT
  if (time >= last.time) return last.x + (time - last.time) * speed * DRIFT
  let low = 0
  let high = marks.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (marks[middle].time <= time) low = middle
    else high = middle
  }
  const a = marks[low]
  const b = marks[high]
  return a.x + ((b.x - a.x) * (time - a.time)) / (b.time - a.time)
}

/**
 * The place of the line at any time. It is smoothed once, from as far before the
 * first mark as the smoothing reaches to as far after the last. Farther out the
 * line is straight, and smoothing would not change it.
 */
function smoothPath(marks: Mark[], speed: number): (time: number) => number {
  const { weights, total } = normalWeights(REACH, SMOOTHING / STEP)

  const start = marks[0].time - REACH * STEP
  const span = marks[marks.length - 1].time + REACH * STEP - start
  const places = Array.from(
    { length: Math.ceil(span / STEP) + 1 },
    (_value, i) =>
      weights.reduce(
        (sum, weight, k) =>
          sum + weight * straight(marks, speed, start + (i + k - REACH) * STEP),
        0
      ) / total
  )

  return (time) => {
    const at = (time - start) / STEP
    const i = Math.floor(at)
    if (i < 0 || i >= places.length - 1) return straight(marks, speed, time)
    return places[i] + (places[i + 1] - places[i]) * (at - i)
  }
}

export function createTrack(
  words: readonly Word[],
  options: TrackOptions
): Track {
  checkWordOrder(words)
  aboveZero(options.size, 'letter size')
  atLeastZero(options.spacing, 'letter spacing')

  const measure = checkedMeasure(words, options.measure)
  const checked = { ...options, measure }
  const lines = linesOf(words, checked)
  const speed = median(
    lines.map((line) => line.width / (endOf(line) - startOf(line)))
  )
  const { letters, marks } = layOut(speed, lines, checked)
  const placeAt = smoothPath(marks, speed)

  return {
    speed,
    lettersAt(time, centerX) {
      finite(time, 'time')
      finite(centerX, 'center')
      const shift = centerX - placeAt(time)
      return letters.map(({ text, x, word }) => ({ text, x: x + shift, word }))
    },
  }
}
