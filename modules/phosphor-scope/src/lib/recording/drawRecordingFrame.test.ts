import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFilmStore } from '@/stores'
import { createFrameDrawer } from './drawRecordingFrame'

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

describe('createFrameDrawer', () => {
  let availableContexts: number
  const createElement = vi.fn(() => ({
    width: 0,
    height: 0,
    getContext: () => (availableContexts-- > 0 ? createContext() : null),
  }))
  const engine = { getAnalysisData: () => null }

  function createRecorder() {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('The test needs a context for the recorder')
    return { getRecordingContext: () => ctx }
  }

  beforeEach(() => {
    availableContexts = Infinity
    vi.stubGlobal('document', { createElement })
    useFilmStore.setState({
      grain: 1,
      scratches: 1,
      dust: 1,
      lightLeaks: 1,
      colorFade: 1,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    useFilmStore.setState(useFilmStore.getInitialState())
  })

  it('creates every canvas before the first frame', () => {
    const drawFrame = createFrameDrawer(engine, createRecorder())
    createElement.mockClear()

    drawFrame(0)
    drawFrame(40)

    expect(createElement).not.toHaveBeenCalled()
  })

  it.each([0, 1, 2, 3, 4, 5, 6])(
    'fails at the start if only %i contexts are available',
    (count) => {
      const recorder = createRecorder()
      availableContexts = count

      expect(() => createFrameDrawer(engine, recorder)).toThrow(
        'no 2D canvas context'
      )
    }
  )
})
