import { describe, expect, it } from 'vitest'
import { characters } from './characters'

describe('characters', () => {
  it('splits plain text into its letters', () => {
    expect(characters('ab c!')).toEqual(['a', 'b', ' ', 'c', '!'])
  })

  it('keeps an accent with its letter, and a joined emoji whole', () => {
    const accented = 'e\u0301'
    const family = '\u{1F468}\u200D\u{1F469}'

    expect(characters(`${accented}a${family}`)).toEqual([accented, 'a', family])
  })
})
