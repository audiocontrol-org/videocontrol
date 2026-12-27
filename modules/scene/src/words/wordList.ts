/** The words of a song and when each is sung. */
import { finite, wholeNumber } from '../check'

export interface Word {
  text: string
  /** Seconds in the song. */
  start: number
  end: number
  /** Words with the same number stand on one line. */
  line: number
}

type Numbered = 'start' | 'end' | 'line'

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Errors name a word by its place in the list, counted from 1. */
const named = (number: number, text: string) => `word ${number} ("${text}")`

function numberOf(
  entry: Record<string, unknown>,
  field: Numbered,
  who: string
): number {
  const value = entry[field]
  const name = `${field} of ${who}`
  if (typeof value !== 'number') {
    const given = JSON.stringify(value)
    throw new Error(`The ${name} must be a number, not ${given}`)
  }
  finite(value, name)
  return value
}

function wordOf(entry: unknown, number: number): Word {
  if (!isObject(entry)) {
    throw new Error(`Word ${number} must be an object with text and times`)
  }
  const { text } = entry
  if (typeof text !== 'string' || text.trim() === '') {
    throw new Error(
      `The text of word ${number} must be a text that is not empty`
    )
  }
  const who = named(number, text)
  const start = numberOf(entry, 'start', who)
  const end = numberOf(entry, 'end', who)
  const line = numberOf(entry, 'line', who)
  wholeNumber(line, `line of ${who}`)
  return { text, start, end, line }
}

/** Throws unless the words have a length and follow each other. */
export function checkWordOrder(words: readonly Word[]): void {
  if (words.length === 0) throw new Error('The word list is empty')
  words.forEach((word, i) => {
    const who = `Word ${i + 1} ("${word.text}")`
    if (word.end <= word.start) {
      throw new Error(`${who} must end after it starts`)
    }
    if (i === 0) return
    const before = words[i - 1]
    if (word.start < before.start) {
      throw new Error(`${who} starts before the word before it`)
    }
    if (word.start < before.end) {
      throw new Error(`${who} overlaps ${named(i, before.text)}`)
    }
    if (word.line < before.line) {
      throw new Error(`The line of ${named(i + 1, word.text)} goes back`)
    }
  })
}

/** Reads a word list from parsed JSON. Other fields are left out. */
export function parseWordList(json: unknown): Word[] {
  if (!Array.isArray(json)) throw new Error('The word list must be an array')
  const words = json.map((entry: unknown, i) => wordOf(entry, i + 1))
  checkWordOrder(words)
  return words
}
