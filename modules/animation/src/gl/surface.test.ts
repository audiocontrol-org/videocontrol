import { describe, expect, it } from 'vitest'
import { paintAfresh, type PenState } from './surface'

/** A pen that keeps its scale and fill as the canvas does, and nothing else. */
function createPen() {
  const saved: { scale: number; fillStyle: PenState['fillStyle'] }[] = []
  let scale = 1
  const cleared: number[] = []
  const pen: PenState & { scale(): number } = {
    fillStyle: '#000',
    scale: () => scale,
    save() {
      saved.push({ scale, fillStyle: this.fillStyle })
    },
    restore() {
      const state = saved.pop()
      if (state) ({ scale, fillStyle: this.fillStyle } = state)
    },
    setTransform(to: number) {
      scale = to
    },
    clearRect(_x, _y, width) {
      cleared.push(width * scale)
    },
  }
  return { pen, cleared }
}

const SIZE = { width: 320, height: 180, scale: 0.25 }

describe('paintAfresh', () => {
  it('paints with the scale and a white fill', () => {
    const { pen } = createPen()
    const seen: unknown[] = []

    paintAfresh(pen, SIZE, () => seen.push(pen.scale(), pen.fillStyle))

    expect(seen).toEqual([0.25, '#fff'])
  })

  it('leaves no setting behind when the painting throws', () => {
    const { pen, cleared } = createPen()
    const fail = () => {
      throw new Error('negative radius')
    }

    expect(() => paintAfresh(pen, SIZE, fail)).toThrow('negative radius')

    expect(pen.scale()).toBe(1)
    expect(pen.fillStyle).toBe('#000')
    paintAfresh(pen, SIZE, () => {})
    expect(cleared).toEqual([320, 320])
  })
})
