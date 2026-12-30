import { describe, expect, it } from 'vitest'
import { parseWordList } from './wordList'

const first = { text: 'blorp', start: 1, end: 2, line: 0 }
const second = { text: 'zindle', start: 2.5, end: 3, line: 0 }

describe('parseWordList', () => {
  it('gives the words without their extra fields', () => {
    const words = parseWordList([{ ...first, score: 0.9 }, second])

    expect(words).toEqual([first, second])
  })

  it('lets a word start as the one before it ends', () => {
    expect(() => parseWordList([first, { ...second, start: 2 }])).not.toThrow()
  })

  it.each<[string, object, string]>([
    ['no start', { start: undefined }, 'start of word 2 ("zindle")'],
    ['a start as text', { start: '2.5' }, 'start of word 2 ("zindle")'],
    ['an endless end', { end: Infinity }, 'end of word 2 ("zindle")'],
    ['no line', { line: undefined }, 'line of word 2 ("zindle")'],
    ['half a line', { line: 0.5 }, 'line of word 2 ("zindle")'],
    ['no length', { end: 2.5 }, 'Word 2 ("zindle") must end after'],
    ['an end first', { end: 2.4 }, 'Word 2 ("zindle") must end after'],
    ['a start too early', { start: 0.5 }, 'Word 2 ("zindle") starts before'],
    ['an overlap', { start: 1.9 }, 'Word 2 ("zindle") overlaps word 1'],
    ['a line back', { line: -1 }, 'line of word 2 ("zindle") goes back'],
    ['empty text', { text: ' ' }, 'text of word 2'],
    ['no text', { text: undefined }, 'text of word 2'],
  ])('refuses %s', (_name, change, message) => {
    expect(() => parseWordList([first, { ...second, ...change }])).toThrow(
      message
    )
  })

  it.each<[string, unknown, string]>([
    ['an empty list', [], 'word list is empty'],
    ['what is not a list', { words: [first] }, 'must be an array'],
    ['a word that is not an object', [first, null], 'Word 2 must be'],
  ])('refuses %s', (_name, json, message) => {
    expect(() => parseWordList(json)).toThrow(message)
  })
})
