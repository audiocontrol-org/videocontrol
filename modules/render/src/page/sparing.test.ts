import type { Lamp, Paper } from '@videocontrol/animation'
import { describe, expect, it } from 'vitest'
import { sparing } from '@/page/sparing'

const LAMP: Lamp = { x: 0, y: 0, reach: 1, power: 1, tint: [0, 0, 0] }
const LOOK = { color: '#111111', lift: 1, glow: 0 }

/** A paper that says what was done to it, and refuses one color. */
function setup() {
  const done: string[] = []
  const inner: Paper = {
    begin: (background) => void done.push(`begin ${background}`),
    glowingDisc: (radius) => void done.push(`disc ${radius}`),
    sheet: (shape, { color }) => {
      if (color === 'bad') throw new Error('a bad color')
      const first = 'poly' in shape ? shape.poly[0][0] : 'limbs'
      done.push(`sheet ${first}`)
    },
    letters: () => void done.push('letters'),
    get canvas(): OffscreenCanvas {
      done.push('read')
      throw new Error('no canvas here')
    },
  }
  const paper = sparing(inner)
  const read = () => expect(() => paper.canvas).toThrow('no canvas here')
  /** Draws a picture of some sheets, and says what had to be drawn for it. */
  function picture(...sheets: number[]): string[] {
    done.length = 0
    paper.begin('#000000', LAMP, 0)
    for (const x of sheets) paper.sheet({ poly: [[x, 0]] }, LOOK)
    read()
    return [...done]
  }
  return { paper, done, picture, read }
}

const ONE_AND_TWO = ['begin #000000', 'sheet 1', 'sheet 2', 'read']

describe('sparing', () => {
  it('draws nothing for a picture like the last one', () => {
    const { picture } = setup()
    expect(picture(1, 2)).toEqual(ONE_AND_TWO)
    expect(picture(1, 2)).toEqual(['read'])
    expect(picture(1, 2)).toEqual(['read'])
  })

  it('draws all of a picture that differs, ends early or goes on', () => {
    const { picture } = setup()
    picture(1, 3)
    expect(picture(1, 2)).toEqual(ONE_AND_TWO)
    expect(picture(1)).toEqual(['begin #000000', 'sheet 1', 'read'])
    expect(picture(1, 2)).toEqual(ONE_AND_TWO)
  })

  it('draws what was passed, also if it is changed afterwards', () => {
    const { paper, done, picture } = setup()
    picture(1, 3)
    done.length = 0
    const point: [number, number] = [1, 0]
    paper.begin('#000000', LAMP, 0)
    paper.sheet({ poly: [point] }, LOOK)
    point[0] = 9
    paper.sheet({ poly: [[2, 0]] }, LOOK)
    expect(done).toEqual(['begin #000000', 'sheet 1', 'sheet 2'])
  })

  it('shows a picture that is read before it is finished, and goes on', () => {
    const { paper, done, picture, read } = setup()
    picture(1, 2)
    done.length = 0
    paper.begin('#000000', LAMP, 0)
    paper.sheet({ poly: [[1, 0]] }, LOOK)
    read()
    paper.sheet({ poly: [[2, 0]] }, LOOK)
    expect(done).toEqual(['begin #000000', 'sheet 1', 'read', 'sheet 2'])
  })

  it('does not take a picture for drawn that ended in an error', () => {
    const { paper, picture } = setup()
    picture(1, 2)
    paper.begin('#222222', LAMP, 0)
    const bad = { ...LOOK, color: 'bad' }
    expect(() => paper.sheet({ poly: [[1, 0]] }, bad)).toThrow('a bad color')
    expect(picture(1, 2)).toEqual(ONE_AND_TWO)
  })

  it('knows what the canvas holds after a picture that nobody read', () => {
    const { paper, picture } = setup()
    picture(1, 2)
    paper.begin('#000000', LAMP, 0)
    expect(picture(1, 2)).toEqual(['read'])
    expect(picture(1)).toEqual(['begin #000000', 'sheet 1', 'read'])
  })
})
