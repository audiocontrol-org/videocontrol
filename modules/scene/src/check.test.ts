import { describe, expect, it } from 'vitest'
import {
  aboveZero,
  atLeastZero,
  finite,
  fraction,
  wholeAboveZero,
  wholeNumber,
} from './check'

describe('atLeastZero', () => {
  it('accepts 0 and more', () => {
    expect(() => atLeastZero(0, 'lift')).not.toThrow()
    expect(() => atLeastZero(2.5, 'lift')).not.toThrow()
  })

  it.each([-0.1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses %d and names the value',
    (value) => {
      expect(() => atLeastZero(value, 'lift')).toThrow(`lift`)
      expect(() => atLeastZero(value, 'lift')).toThrow(`${value}`)
    }
  )
})

describe('aboveZero', () => {
  it('accepts more than 0', () => {
    expect(() => aboveZero(0.1, 'reach')).not.toThrow()
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses %d and names the value',
    (value) => {
      expect(() => aboveZero(value, 'reach')).toThrow(`reach`)
    }
  )
})

describe.each<[string, typeof finite, number[], number[]]>([
  ['finite', finite, [-7.5, 0, 1e9], [Number.NaN, -Infinity, Infinity]],
  ['fraction', fraction, [0, 0.5, 1], [-0.01, 1.01, Number.NaN]],
  ['wholeNumber', wholeNumber, [-3, 0, 12], [0.5, Number.NaN, 2 ** 60]],
  ['wholeAboveZero', wholeAboveZero, [1, 1920], [0, -1, 1.5, Number.NaN]],
])('%s', (_name, check, good, bad) => {
  it.each(good)('accepts %d', (value) => {
    expect(() => check(value, 'thing')).not.toThrow()
  })

  it.each(bad)('refuses %d and names the value', (value) => {
    expect(() => check(value, 'thing')).toThrow('The thing must be')
    expect(() => check(value, 'thing')).toThrow(`not ${value}`)
  })
})
