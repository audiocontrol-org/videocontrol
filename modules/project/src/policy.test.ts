import { format } from 'prettier'
import { describe, expect, it } from 'vitest'
import { fingerprint, readPolicy } from './policy'

const FILE = 'agreements/oars-rest.md'

const TEXT = `---
name: oars-rest
title: The oars rest at the end
kind: creative
stages: [direction, making]
questions:
  - id: when
    ask: When do they rest?
settings:
  seconds: 4
---

## Intent

The boat arrives. Nobody has to row any more, and *everybody* can see it.

## In practice

* The last shot is long.
* Nothing else moves.
`

const read = (text: string) => readPolicy(text, FILE)

describe('readPolicy', () => {
  it('reads all parts', () => {
    expect(read(TEXT)).toEqual({
      name: 'oars-rest',
      title: 'The oars rest at the end',
      kind: 'creative',
      stages: ['direction', 'making'],
      from: undefined,
      questions: [{ id: 'when', ask: 'When do they rest?' }],
      guard: undefined,
      settings: { seconds: 4 },
      intent:
        'The boat arrives. Nobody has to row any more, and *everybody* can see it.',
      practice: '* The last shot is long.\n* Nothing else moves.',
    })
  })

  it('knows from which standard set it was taken', () => {
    const text = TEXT.replace('kind:', 'from: standard 3\nkind:')
    expect(read(text).from).toBe(3)
  })

  it('knows an intent that nobody gave', () => {
    const text = TEXT.replace(/The boat arrives.*/, 'Nobody gave a reason.')
    expect(read(text).intent).toBeUndefined()
  })

  it('needs no more than the header and an intent', () => {
    const text = TEXT.replace(/questions:[^]*seconds: 4\n/, '').replace(
      /## In practice[^]*/,
      ''
    )
    expect(read(text)).toMatchObject({
      questions: [],
      settings: {},
      practice: undefined,
    })
  })

  it.each([
    ['no header', '## Intent\n\nA.\n', 'needs a header'],
    ['no intent', TEXT.replace('## Intent', '## In short'), '"In short"'],
    ['only a practice', TEXT.replace(/## Intent[^#]*/, ''), '"## Intent"'],
    ['an empty intent', TEXT.replace(/The boat arr.*/, ''), '"## Intent"'],
    ['two intents', `${TEXT}\n## Intent\n\nB.\n`, 'twice'],
    ['text before the intent', TEXT.replace('## In', 'Hm.\n\n## In'), 'Hm.'],
    ['another name', TEXT.replace('name: oars', 'name: ores'), 'ores-rest'],
    ['an unknown stage', TEXT.replace('making]', 'sleeping]'), 'stages'],
    ['an unknown field', TEXT.replace('kind:', 'mood: calm\nkind:'), 'mood'],
    ['a broken header', TEXT.replace('[direction', '[[direction'), 'header'],
    [
      'an id that is used twice',
      TEXT.replace('settings:', '  - id: when\n    ask: Really?\nsettings:'),
      '"when"',
    ],
    [
      'an unknown check',
      TEXT.replace('kind:', 'guard: no-swimming\nkind:'),
      'guard',
    ],
  ])('refuses a file with %s, and names the file', (_, text, message) => {
    expect(() => read(text)).toThrow(message)
    expect(() => read(text)).toThrow(FILE)
  })
})

describe('fingerprint', () => {
  const of = (text: string) => fingerprint(read(text))

  it('has the same fingerprint after a formatter has moved the lines', () => {
    const formatted = TEXT.replace('arrives. Nobody', 'arrives.\nNobody')
      .replaceAll('\n* ', '\n- ')
      .replace('*everybody*', '_everybody_')
      .replace('title: The oars rest at the end\nkind: creative', (lines) =>
        lines.split('\n').reverse().join('\n')
      )
      .replaceAll('\n', '\r\n')
    expect(of(formatted)).toBe(of(TEXT))
  })

  it.each([
    ['a table', '| a | b |\n|--|--|\n| long word | c |'],
    ['numbers', '1) First\n3) Second'],
    ['a list with stars', '* First\n* Second'],
    ['code between ~~~', '~~~\nrow()\n~~~'],
    ['a line of stars', 'First\n\n***\n\nSecond'],
    ['a star alone', 'Three * four strokes'],
    ['emphasis', '*All* of __them__ row'],
  ])('has the same fingerprint after Prettier for %s', async (_, practice) => {
    const text = TEXT.replace(
      /## In practice[^]*/,
      `## In practice\n\n${practice}\n`
    )
    const formatted = await format(text, { parser: 'markdown' })
    expect(formatted).not.toBe(text)
    expect(of(formatted)).toBe(of(text))
  })

  it.each([
    ['one word of the intent', ['Nobody has', 'Somebody has']],
    ['one word of the practice', ['last shot', 'first shot']],
    ['a setting', ['seconds: 4', 'seconds: 5']],
    ['a question', ['When do', 'Where do']],
  ])('has another fingerprint when %s changes', (_, [before, after]) => {
    expect(of(TEXT.replace(before, after))).not.toBe(of(TEXT))
  })
})
