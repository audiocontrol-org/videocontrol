import { describe, expect, it } from 'vitest'
import { useScopeStore } from '@/stores'
import { lissajous } from './lissajous'
import { spectrum } from './spectrum'
import type { Point } from './trace'
import { waveform } from './waveform'

const SCREEN = {
  width: 800,
  height: 600,
  center: { x: 410, y: 320 },
  baseline: 590,
}
const { params } = useScopeStore.getInitialState()

function data(left: number, right: number, frequency = 0) {
  return {
    timeDomainLeft: new Uint8Array(2048).fill(left),
    timeDomainRight: new Uint8Array(2048).fill(right),
    frequencyData: new Uint8Array(1024).fill(frequency),
  }
}

/** The largest and the smallest x and y. */
function bounds(points: Point[]) {
  const xs = points.map(({ x }) => x)
  const ys = points.map(({ y }) => y)
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  }
}

describe('traces on a screen that is not square', () => {
  it('the waveform spans the width, with silence on the center line', () => {
    const { left, right, top, bottom } = bounds(
      waveform.getPoints(data(128, 128), SCREEN, params)
    )
    expect(left).toBe(0)
    expect(right).toBeGreaterThan(SCREEN.width * 0.99)
    expect([top, bottom]).toEqual([320, 320])
  })

  it('a full-scale waveform stays on the screen', () => {
    for (const level of [0, 255]) {
      const { top, bottom } = bounds(
        waveform.getPoints(data(level, level), SCREEN, params)
      )
      expect(top).toBeGreaterThan(0)
      expect(bottom).toBeLessThan(SCREEN.height)
    }
  })

  it('the Lissajous figure is centered, with equal scales', () => {
    const [silence] = lissajous.getPoints(data(128, 128), SCREEN, params)
    expect(silence).toEqual(SCREEN.center)

    const [point] = lissajous.getPoints(data(192, 192), SCREEN, params)
    expect(point.x - SCREEN.center.x).toBeGreaterThan(0)
    expect(point.x - SCREEN.center.x).toBe(SCREEN.center.y - point.y)
  })

  it('the spectrum spans the width, up from its zero line', () => {
    const silence = bounds(spectrum.getPoints(data(0, 0), SCREEN, params))
    expect(silence.left).toBe(0)
    expect(silence.right).toBeGreaterThan(SCREEN.width * 0.99)
    expect([silence.top, silence.bottom]).toEqual([590, 590])

    const loud = bounds(spectrum.getPoints(data(0, 0, 255), SCREEN, params))
    expect(loud.top).toBeGreaterThan(0)
    expect(loud.top).toBeLessThan(SCREEN.height * 0.2)
  })
})
