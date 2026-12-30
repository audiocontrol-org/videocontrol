import { afterEach, expect, it, vi } from 'vitest'
import { createFakeContext, createTarget } from '@videocontrol/animation/fakes'
import { useScopeStore } from '@/stores'
import { createScreenDrawer } from './drawScreen'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('draws the trace of each sound at its own height', () => {
  const heights: number[] = []
  vi.stubGlobal('document', {
    createElement: () => {
      const ctx = createFakeContext()
      Object.defineProperty(ctx, 'moveTo', {
        value: (_x: number, y: number) => heights.push(y),
      })
      return { getContext: () => ctx }
    },
  })
  const drawScreen = createScreenDrawer(1)
  const sounds = [100, 128, 156].map((level) => ({
    analysisData: {
      timeDomainLeft: new Uint8Array(8).fill(level),
      timeDomainRight: new Uint8Array(8).fill(level),
      frequencyData: new Uint8Array(8),
    },
    ticks: 1,
  }))
  const screen = {
    width: 100,
    height: 100,
    center: { x: 50, y: 50 },
    baseline: 90,
  }
  const { params } = useScopeStore.getInitialState()
  drawScreen(createTarget(), screen, sounds, params)

  expect(heights).toEqual([58.75, 50, 41.25])
})
