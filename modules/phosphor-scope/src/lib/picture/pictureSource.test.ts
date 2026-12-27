import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFilmStore, useScopeStore } from '@/stores'
import { createPictureSource } from './pictureSource'

/** A 2D context that accepts every call and draws nothing. */
function createContext() {
  const pixels = (width: number, height: number) => ({
    data: new Uint8ClampedArray(width * height * 4),
  })
  const gradient = () => ({ addColorStop: () => {} })
  const methods: Record<string, unknown> = {
    canvas: { width: 160, height: 90 },
    createImageData: pixels,
    getImageData: (_x: number, _y: number, width: number, height: number) =>
      pixels(width, height),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
  }
  return new Proxy(methods, {
    get: (target, name) => target[String(name)] ?? (() => {}),
  })
}

describe('createPictureSource', () => {
  let availableContexts: number
  const createElement = vi.fn(() => ({
    width: 0,
    height: 0,
    getContext: () => (availableContexts-- > 0 ? createContext() : null),
  }))
  const readInputs = vi.fn(() => ({
    format: 'square' as const,
    analysisData: null,
    scope: useScopeStore.getInitialState().params,
    film: {
      ...useFilmStore.getInitialState().params,
      grain: 1,
      scratches: 1,
      dust: 1,
      lightLeaks: 1,
    },
  }))

  function createTarget() {
    const ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) throw new Error('The test needs a context for the target')
    return ctx
  }

  beforeEach(() => {
    vi.clearAllMocks()
    availableContexts = Infinity
    vi.stubGlobal('document', { createElement })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('draws one picture for every canvas in the same animation frame', () => {
    const source = createPictureSource(readInputs)
    const page = createTarget()
    const recording = createTarget()

    source.drawFrame(page, 10)
    source.drawFrame(recording, 10)
    expect(readInputs).toHaveBeenCalledTimes(1)
    for (const { canvas } of [page, recording]) {
      expect([canvas.width, canvas.height]).toEqual([1080, 1080])
    }

    source.drawFrame(page, 20)
    expect(readInputs).toHaveBeenCalledTimes(2)
  })

  it('creates every canvas before the first frame', () => {
    const source = createPictureSource(readInputs)
    const target = createTarget()
    createElement.mockClear()

    source.drawFrame(target, 0)
    source.drawFrame(target, 40)

    expect(createElement).not.toHaveBeenCalled()
  })

  it('restarts with new canvases, also within the same animation frame', () => {
    const source = createPictureSource(readInputs)
    const target = createTarget()
    source.drawFrame(target, 10)
    createElement.mockClear()

    source.restart()
    source.drawFrame(target, 10)

    expect(createElement).toHaveBeenCalled()
    expect(readInputs).toHaveBeenCalledTimes(2)
  })

  it.each([0, 1, 2, 3, 4, 5, 6])(
    'fails to restart if only %i contexts are available',
    (count) => {
      const source = createPictureSource(readInputs)
      availableContexts = count

      expect(() => source.restart()).toThrow(
        'Cannot create a 2D canvas context'
      )
    }
  )
})
