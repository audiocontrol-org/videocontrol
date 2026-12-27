import { describe, expect, it } from 'vitest'
import { parseColor } from './color'

describe('parseColor', () => {
  it('gives red, green and blue from 0 to 1', () => {
    expect(parseColor('#FF0033')).toEqual([1, 0, 0.2])
    expect(parseColor('#2c4e5c')).toEqual([44 / 255, 78 / 255, 92 / 255])
  })

  it.each(['', 'red', '#FFF', '2C4E5C', '#2C4E5G', '#2C4E5C80', ' #2C4E5C'])(
    'refuses "%s" and names it',
    (color) => {
      expect(() => parseColor(color)).toThrow(`"${color}"`)
    }
  )
})
