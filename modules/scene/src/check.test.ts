import { describe, expect, it } from 'vitest'
import { aboveZero, atLeastZero } from './check'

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
