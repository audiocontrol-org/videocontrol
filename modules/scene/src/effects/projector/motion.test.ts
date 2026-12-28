import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../random'
import { calculateWeave, getFilmGrade } from './motion'

describe('getFilmGrade', () => {
  it('leaves the picture alone without flicker and color fade', () => {
    expect(
      getFilmGrade(500, { flicker: 0, colorFade: 0 }, seededRandom(1))
    ).toBe('none')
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
      expect(getFilmGrade(500, film, seededRandom(1))).toMatch(grade)
    }
  )
})

describe('flicker', () => {
  const grade = (seed: number) =>
    getFilmGrade(500, { flicker: 0.5, colorFade: 0 }, seededRandom(seed))

  it('follows its time and its random numbers only', () => {
    expect(grade(1)).toBe(grade(1))
    expect(grade(2)).not.toBe(grade(1))
  })
})

describe('calculateWeave', () => {
  it('moves by the time, and more in a taller picture', () => {
    const small = calculateWeave(500, 1, 1000)

    expect(small.x).not.toBe(0)
    expect(calculateWeave(900, 1, 1000)).not.toEqual(small)
    expect(calculateWeave(500, 1, 2000)).toEqual({
      x: small.x * 2,
      y: small.y * 2,
    })
  })

  it('is still without weave', () => {
    expect(calculateWeave(500, 0, 1000)).toEqual({ x: 0, y: 0 })
  })
})
