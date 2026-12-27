import { FILM_FRAME_RATE } from '@videocontrol/video-core'
import { stubAudioContext } from '@videocontrol/video-core/test'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeContext, createTarget } from '@/lib/canvas/canvas.fakes'
import { useAudioStore, useScopeStore } from '@/stores'
import { drawDust } from './film/dust'
import { drawScratches } from './film/scratches'
import type { Scratch } from './film/scratches'
import { createScreenDrawer } from './rendering'

/** The effects were tuned on a page with this many pictures per second. */
const TUNED_RATE = 60

function alphaOf(color: unknown): number {
  const alpha = Number(/([\d.e-]+)\)$/.exec(String(color))?.[1])
  if (Number.isNaN(alpha)) throw new Error(`No alpha in ${String(color)}`)
  return alpha
}

describe('effects at the film frame rate', () => {
  beforeEach(() => {
    vi.stubGlobal('document', {
      createElement: () => ({ getContext: createFakeContext }),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Every value that is given to a property of the context. */
  function recordValues(
    ctx: CanvasRenderingContext2D,
    property: 'fillStyle' | 'strokeStyle'
  ): unknown[] {
    const values: unknown[] = []
    Object.defineProperty(ctx, property, {
      set: (value: unknown) => values.push(value),
    })
    return values
  }

  it('dust stays as long as on a page at 60 fps', () => {
    const ctx = createTarget()
    const pieces = 400
    let pictures = 0
    for (let i = 0; i < pieces; i++) {
      let dust = drawDust(ctx, 100, 100, [], 0)
      const { x } = dust[0]
      while (dust.some((particle) => particle.x === x)) {
        pictures++
        dust = drawDust(ctx, 100, 100, dust, 0)
      }
    }
    const seconds = pictures / pieces / FILM_FRAME_RATE
    // It had a life of 60 to 259 pictures, and one more at the end
    expect(Math.abs(seconds - 160.5 / TUNED_RATE)).toBeLessThan(0.2)
  })

  it('scratches appear as often and show as long as on a page at 60 fps', () => {
    const ctx = createTarget()
    const colors = recordValues(ctx, 'strokeStyle')
    const seconds = 2000
    const seen = new Set<number>()
    let scratches: Scratch[] = []
    for (let i = 0; i < seconds * FILM_FRAME_RATE; i++) {
      scratches = drawScratches(ctx, 100, 100, scratches, 1)
      scratches.forEach(({ x }) => seen.add(x))
    }
    const visible = colors.filter((color) => alphaOf(color) > 0).length
    const shownFor = visible / seen.size / FILM_FRAME_RATE

    const perSecond = seen.size / seconds
    expect(Math.abs(perSecond / (0.08 * TUNED_RATE) - 1)).toBeLessThan(0.08)
    // It had a life of 2 to 9 pictures
    expect(Math.abs(shownFor / (5.5 / TUNED_RATE) - 1)).toBeLessThan(0.08)
  })

  it('the spectrum follows the sound as fast as on a page at 60 fps', () => {
    const context = stubAudioContext()
    useAudioStore.getState().engine.init()
    const [{ value: analyser }] = context.createAnalyser.mock.results

    // The analyser smooths each time that a picture reads it
    const leftAfterOneSecond = analyser.smoothingTimeConstant ** FILM_FRAME_RATE
    expect(leftAfterOneSecond).toBeCloseTo(0.8 ** TUNED_RATE, 8)
  })

  it('a trace fades as fast as on a page at 60 fps', () => {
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
    const drawScreen = createScreenDrawer()
    const { params } = useScopeStore.getInitialState()
    drawScreen(createTarget(), 100, null, { ...params, persistence: 0.9 })

    const leftAfterOneSecond = (1 - alphaOf(colors[0])) ** FILM_FRAME_RATE
    expect(leftAfterOneSecond).toBeCloseTo(0.9 ** TUNED_RATE, 5)
  })
})
