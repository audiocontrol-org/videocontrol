import { describe, expect, it } from 'vitest'
import { mixColors, parseColor } from './color'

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

describe('mixColors', () => {
  it('goes from the first color to the second', () => {
    expect(mixColors('#0a1b2c', '#FFFFFF', 0)).toBe('#0a1b2c')
    expect(mixColors('#0a1b2c', '#FF0304', 1)).toBe('#ff0304')
    expect(mixColors('#000000', '#ff6432', 0.5)).toBe('#803219')
  })

  it('refuses a share outside of 0 to 1', () => {
    expect(() => mixColors('#000000', '#ffffff', 1.1)).toThrow('share')
  })
})
