import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeContext, createTarget } from '@videocontrol/scene/fakes'
import { TICKS_PER_PICTURE, TICKS_PER_SECOND } from '@videocontrol/scene'
import { useScopeStore } from '@/stores'
import { createScreenDrawer } from './drawScreen'

/**
 * One pixel that is filled like a canvas in Chrome, which rounds each result to
 * one of 256 levels. A small step then stops having an effect on a dark pixel.
 */
class RoundingPixel {
  level = 255
  fillStyle = ''
  globalCompositeOperation = 'source-over'

  fillRect(): void {
    const [color, , , alpha = 1] = (
      this.fillStyle.match(/[\d.]+(e-\d+)?/g) ?? []
    ).map(Number)
    const blended = {
      'source-over': color,
      difference: Math.abs(this.level - color),
      lighter: Math.min(255, this.level + color),
    }[this.globalCompositeOperation]
    if (blended === undefined || Number.isNaN(blended)) {
      throw new Error(`Cannot fill with ${this.globalCompositeOperation}`)
    }
    this.level = Math.round(this.level + (blended - this.level) * alpha)
  }
}

const SCREEN = {
  width: 100,
  height: 100,
  center: { x: 50, y: 50 },
  baseline: 90,
}

function alphaOf(color: unknown): number {
  const alpha = Number(/([\d.e-]+)\)$/.exec(String(color))?.[1])
  if (Number.isNaN(alpha)) throw new Error(`No alpha in ${String(color)}`)
  return alpha
}

describe('a trace at the film frame rate', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fades by the time that passes', () => {
    const colors: unknown[] = []
    vi.stubGlobal('document', {
      createElement: () => {
        const ctx = createFakeContext()
        Object.defineProperty(ctx, 'fillStyle', {
          set: (value: unknown) => colors.push(value),
        })
        return { width: 0, height: 0, getContext: () => ctx }
      },
    })
    const drawScreen = createScreenDrawer(1)
    const { params } = useScopeStore.getInitialState()
    const screen = {
      width: 100,
      height: 100,
      center: { x: 50, y: 50 },
      baseline: 90,
    }
    const sounds = [1, 30].map((ticks) => ({ analysisData: null, ticks }))
    drawScreen(createTarget(), screen, sounds, { ...params, persistence: 0.9 })

    const left = colors.slice(0, 2).map((color) => 1 - alphaOf(color))
    expect(left[0]).toBeCloseTo(0.9, 10)
    expect(left[1]).toBeCloseTo(0.9 ** 30, 10)
  })
})

describe('a trace after the sound has ended', () => {
  let pixels: RoundingPixel[]

  beforeEach(() => {
    pixels = []
    vi.stubGlobal('document', {
      createElement: () => {
        const pixel = new RoundingPixel()
        pixels.push(pixel)
        const ctx = createFakeContext()
        const fake = new Proxy(ctx, {
          get: (target, name) =>
            name === 'fillRect'
              ? () => pixel.fillRect()
              : Reflect.get(target, name),
          set: (_target, name, value) =>
            Reflect.set(pixel, name, value) || true,
        })
        return { width: 0, height: 0, getContext: () => fake }
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** The level of the trace's pixel after each picture. */
  function fade(persistence: number, seconds: number): number[] {
    const target = createTarget()
    const drawScreen = createScreenDrawer(1)
    // The target's pixel, then the traces' pixel, then the noise's
    const traces = pixels[1]
    const { params } = useScopeStore.getInitialState()
    const sounds = [1, 1, TICKS_PER_PICTURE - 2].map((ticks) => ({
      analysisData: null,
      ticks,
    }))
    const levels: number[] = []
    const pictures = (seconds * TICKS_PER_SECOND) / TICKS_PER_PICTURE
    for (let i = 0; i < pictures; i++) {
      drawScreen(target, SCREEN, sounds, { ...params, persistence })
      levels.push(traces.level)
    }
    return levels
  }

  it.each([0.5, 0.85, 0.95, 0.98])(
    'gets fully dark at a persistence of %f',
    (persistence) => {
      const levels = fade(persistence, 10)
      expect(levels.at(-1)).toBe(0)
      expect(Math.max(...levels.slice(-48))).toBe(0)
    }
  )

  it.each([0.85, 0.95, 0.98])(
    'can be seen for nearly as long as without rounding at %f',
    (persistence) => {
      const visible = 40
      const ideal =
        Math.log(visible / 255) / Math.log(persistence) / TICKS_PER_PICTURE
      const pictures = fade(persistence, 10).filter((l) => l >= visible).length
      expect(pictures).toBeGreaterThan(ideal * 0.85 - 1)
      expect(pictures).toBeLessThanOrEqual(ideal + 2)
    }
  )
})
