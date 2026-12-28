import { describe, expect, it } from 'vitest'
import { grainPlace, BACKGROUND_SHEET } from './grain'

const SEED = 5
const TOUCHES = Array.from({ length: 200 }, (_, touch) => touch)

/** How far each touch moves a sheet from the middle of where it gets to. */
function movements(sheet: number, seed = SEED) {
  const places = TOUCHES.map((touch) => grainPlace(seed, sheet, touch))
  const axis = (i: 0 | 1) => {
    const all = places.map((place) => place[i])
    const own = Math.min(...all) + 1
    return { own, moves: all.map((value) => value - own) }
  }
  return { x: axis(0), y: axis(1) }
}

describe('grainPlace', () => {
  it.each([BACKGROUND_SHEET, 1, 2, 17])(
    'moves sheet %d by -1, 0 or 1 pixel each way',
    (sheet) => {
      for (const { own, moves } of Object.values(movements(sheet))) {
        expect(Number.isInteger(own)).toBe(true)
        expect(new Set(moves)).toEqual(new Set([-1, 0, 1]))
      }
    }
  )

  it('chooses the two directions apart, anew for each touch', () => {
    const { x, y } = movements(1)
    const pairs = new Set(TOUCHES.map((t) => `${x.moves[t]} ${y.moves[t]}`))

    expect(pairs.size).toBe(9)
  })

  it('moves each sheet in its own way', () => {
    expect(movements(1).x.moves).not.toEqual(movements(2).x.moves)
  })

  it('gives each sheet its own part of the surface', () => {
    const own = (sheet: number) => {
      const { x, y } = movements(sheet)
      return `${x.own} ${y.own}`
    }

    expect(new Set([1, 2, 3, 4, 5].map(own)).size).toBe(5)
    expect(own(BACKGROUND_SHEET)).toBe('40 40')
    expect(movements(1, SEED + 1).x.own).not.toBe(movements(1).x.own)
  })

  it('repeats for the same touch', () => {
    expect(grainPlace(SEED, 3, 9)).toEqual(grainPlace(SEED, 3, 9))
  })
})
