import { describe, expect, it } from 'vitest'
import { getFilmGrade } from './flicker'

describe('getFilmGrade', () => {
  it('leaves the picture alone without flicker and color fade', () => {
    expect(getFilmGrade(500, { flicker: 0, colorFade: 0 })).toBe('none')
  })

  it.each([
    { flicker: 0.5, colorFade: 0, grade: /^brightness\([\d.]+\)$/ },
    { flicker: 0, colorFade: 0.2, grade: /^sepia\(0\.2\)$/ },
    {
      flicker: 0.5,
      colorFade: 0.2,
      grade: /^brightness\([\d.]+\) sepia\(0\.2\)$/,
    },
  ])(
    'combines flicker $flicker and color fade $colorFade',
    ({ grade, ...film }) => {
      expect(getFilmGrade(500, film)).toMatch(grade)
    }
  )
})
