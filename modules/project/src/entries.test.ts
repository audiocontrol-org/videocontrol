import { describe, expect, it } from 'vitest'
import { readNewEntry, readRecord } from '@/entries'
import { LOCKED, recordOf } from '@/entries.fakes'

const FILE = 'agreements/decisions.json'
const FULL = recordOf(LOCKED)

describe('readRecord', () => {
  const read = (change: (record: typeof FULL) => unknown) =>
    readRecord(JSON.stringify(change(structuredClone(FULL))), FILE)
  const withSecond = (parts: object) =>
    read((record) => ({
      ...record,
      entries: record.entries.map((entry) =>
        entry.id === 2 ? { ...entry, ...parts } : entry
      ),
    }))

  it('reads what was written', () => {
    expect(read((record) => record)).toEqual(FULL)
  })

  it.each([
    ['an unknown type', { type: 'nap' }],
    ['no words', { words: undefined }],
    ['empty words', { words: ' ' }],
    ['a time that is none', { at: 'yesterday' }],
    ['a field that does not belong there', { mood: 'calm' }],
  ])('refuses an entry with %s, and names file and entry', (_, parts) => {
    expect(() => withSecond(parts)).toThrow(`${FILE}, entry 2`)
  })

  it.each([
    ['a number twice', 1],
    ['a number left out', 3],
  ])('refuses %s', (_, id) => {
    expect(() => withSecond({ id })).toThrow(
      `${FILE} has the number ${id} where entry 2 should be`
    )
  })

  it('refuses a file that is no JSON', () => {
    expect(() => readRecord('{', FILE)).toThrow(FILE)
  })
})

describe('readNewEntry', () => {
  const HEAD = { heard: 'chat', words: 'Go.', why: null }
  const read = (parts: object) =>
    readNewEntry(JSON.stringify({ ...HEAD, ...parts }), 'entry.json')
  const stage = { type: 'stage', stage: 'discovery' }

  it('reads an entry as a person writes it', () => {
    expect(read(stage)).toEqual({ ...HEAD, ...stage })
  })

  it.each([
    ['id', { ...stage, id: 4 }],
    ['at', { ...stage, at: '2027-01-02T10:00:00.000Z' }],
    [
      'asked',
      {
        type: 'answer',
        agreement: 'a',
        question: 'b',
        answer: 'c',
        asked: 'd',
      },
    ],
    ['agreed', { type: 'exception', agreement: 'a', case: 'b', agreed: 'c' }],
    [
      'before',
      {
        type: 'change',
        agreement: 'a',
        in: 'video',
        before: null,
        after: null,
      },
    ],
  ])('refuses %s, which the tool adds', (field, parts) => {
    expect(() => read(parts)).toThrow(field)
  })

  it('refuses a lock that names a person, and offers a response', () => {
    const lock = { type: 'lock', settled: ['Paper'], version: null, by: 'Sam' }
    expect(() => read(lock)).toThrow(/"by".*"response"/)
  })
})
