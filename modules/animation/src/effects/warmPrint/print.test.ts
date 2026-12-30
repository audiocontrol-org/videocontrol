import { describe, expect, it } from 'vitest'
import { pictureNumber, printAt } from './print'

const at = (n: number, seed = 1, strength = 0.55) =>
  printAt(seed, n, strength, 1280, 720)

describe('pictureNumber', () => {
  it('changes on every second picture at 24 per second', () => {
    for (let frame = 0; frame < 100_000; frame++) {
      const n = Math.floor(frame / 2)
      expect(pictureNumber(frame / 24)).toBe(n)
      // The same time, with another rounding error
      expect(pictureNumber(frame * (1 / 24))).toBe(n)
    }
  })

  it('counts a time that is just short of a picture as that picture', () => {
    expect(pictureNumber(1 / 12 - 1e-12)).toBe(1)
    expect(pictureNumber(1 / 12 - 1e-3)).toBe(0)
  })
})

describe('printAt', () => {
  it('gives a picture the same film each time', () => {
    const first = at(40)
    at(41)

    expect(at(40)).toEqual(first)
  })

  it('gives another film to another picture and another seed', () => {
    expect(at(41)).not.toEqual(at(40))
    expect(at(40, 2)).not.toEqual(at(40))
  })

  it('has as much dirt as the mockup', () => {
    const counts = { specks: 0, hairs: 0, lines: 0 }
    for (let n = 0; n < 4000; n++) {
      const print = at(n)
      counts.specks += print.specks.length
      counts.hairs += print.hairs.length
      counts.lines += print.lines.length
    }

    expect(counts.specks / 4000 / (9 * 0.55)).toBeCloseTo(1, 1)
    expect(counts.hairs / 4000 / (0.8 * 0.55)).toBeCloseTo(1, 1)
    expect(counts.lines / 4000 / (1.3 * 0.55)).toBeCloseTo(1, 1)
  })

  it('moves and flickers with the picture, by a little', () => {
    const prints = Array.from({ length: 200 }, (_value, n) => at(n))

    for (const { weave, flick } of prints) {
      // In shares of the picture
      expect(Math.abs(weave[0])).toBeLessThan(0.01)
      expect(Math.abs(weave[1])).toBeLessThan(0.02)
      expect(Math.abs(flick)).toBeLessThan(0.1)
    }
    expect(new Set(prints.map(({ weave }) => weave[0])).size).toBe(200)
    expect(new Set(prints.map(({ flick }) => flick)).size).toBe(200)
  })

  it('has no dirt and no movement without strength', () => {
    const { specks, hairs, lines, weave } = at(40, 1, 0)

    expect([specks, hairs, lines]).toEqual([[], [], []])
    expect(weave.map(Math.abs)).toEqual([0, 0])
  })
})
