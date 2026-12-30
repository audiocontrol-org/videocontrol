import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFilmStore, useScopeStore } from '@/stores'
import { createFakeContext, createTarget } from '@videocontrol/animation/fakes'
import { createPictureSource } from './pictureSource'

describe('createPictureSource', () => {
  let availableContexts: number
  let brokenCanvases: boolean
  /** Of the screen and the film. */
  let noise: number
  let photo: HTMLCanvasElement
  const drawImage = () =>
    vi.fn(() => {
      if (brokenCanvases) throw new Error('canvas lost')
    })
  const createElement = vi.fn(() => ({
    width: 0,
    height: 0,
    getContext: () =>
      availableContexts-- > 0 ? createFakeContext(drawImage()) : null,
  }))
  const readSettings = vi.fn(() => ({
    format: 'square' as const,
    scope: { ...useScopeStore.getInitialState().params, noiseAmount: noise },
    film: {
      ...useFilmStore.getInitialState().params,
      grain: noise,
      scratches: 1,
      dust: 1,
      lightLeaks: 1,
    },
  }))

  beforeEach(() => {
    vi.clearAllMocks()
    availableContexts = Infinity
    brokenCanvases = false
    noise = 1
    vi.stubGlobal('document', { createElement })
    photo = document.createElement('canvas')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** The moments at which a page with this refresh rate gets a new picture. */
  function newPictures(refreshRate: number, seconds: number, start = 0) {
    const source = createPictureSource(readSettings, () => null, photo)
    const page = createTarget()
    const moments: number[] = []
    for (let i = 0; i <= refreshRate * seconds; i++) {
      const timestamp = start + (i * 1000) / refreshRate
      const before = readSettings.mock.calls.length
      source.drawFrame(page, timestamp)
      if (readSettings.mock.calls.length > before) moments.push(timestamp)
    }
    return moments
  }

  it('gives every canvas the same picture, once', () => {
    const source = createPictureSource(readSettings, () => null, photo)
    const page = createTarget()
    const recording = createTarget()
    const drawEverywhere = (timestamp: number) => {
      source.drawFrame(page, timestamp)
      source.drawFrame(recording, timestamp)
    }

    drawEverywhere(1000)
    drawEverywhere(1000)
    drawEverywhere(1040)
    expect(readSettings).toHaveBeenCalledTimes(1)
    for (const ctx of [page, recording])
      expect(ctx.drawImage).toHaveBeenCalledTimes(1)
    for (const { canvas } of [page, recording]) {
      expect([canvas.width, canvas.height]).toEqual([1080, 1080])
    }

    drawEverywhere(1042)
    expect(readSettings).toHaveBeenCalledTimes(2)
    for (const ctx of [page, recording])
      expect(ctx.drawImage).toHaveBeenCalledTimes(2)
  })

  it('gives a new canvas the picture that is being held', () => {
    const source = createPictureSource(readSettings, () => null, photo)
    source.drawFrame(createTarget(), 1000)
    const late = createTarget()

    source.drawFrame(late, 1010)

    expect(late.drawImage).toHaveBeenCalledTimes(1)
    expect(readSettings).toHaveBeenCalledTimes(1)
  })

  it.each([60, 120, 144])('makes 24 pictures per second at %i Hz', (hz) => {
    const refresh = 1000 / hz
    const moments = newPictures(hz, 10, 12_345.6)
    const gaps = moments.slice(1).map((moment, i) => moment - moments[i])

    expect(Math.abs(moments.length - 240)).toBeLessThanOrEqual(1)
    expect(Math.min(...gaps)).toBeGreaterThan(1000 / 24 - refresh - 0.01)
    expect(Math.max(...gaps)).toBeLessThan(1000 / 24 + refresh + 0.01)
  })

  it('stays at 24 pictures per second for an hour', () => {
    // It takes long to make for this many pictures
    noise = 0
    expect(
      Math.abs(newPictures(59.94, 3600).length - 3600 * 24)
    ).toBeLessThanOrEqual(1)
  })

  it('collects the sound between two pictures', () => {
    const readSound = vi.fn(() => null)
    const source = createPictureSource(readSettings, readSound, photo)
    const page = createTarget()
    for (let i = 0; i < 60; i++) source.drawFrame(page, (i * 1000) / 60)

    expect(readSettings).toHaveBeenCalledTimes(24)
    expect(readSound).toHaveBeenCalledTimes(60)
  })

  it('skips the pictures that a late animation frame has missed', () => {
    const source = createPictureSource(readSettings, () => null, photo)
    const page = createTarget()
    source.drawFrame(page, 0)
    // The time of picture 12, and then just before and after that of picture 13
    source.drawFrame(page, 510)
    source.drawFrame(page, 540)
    expect(readSettings).toHaveBeenCalledTimes(2)
    source.drawFrame(page, 542)
    expect(readSettings).toHaveBeenCalledTimes(3)
  })

  it('holds the first picture of a restart until its next film frame', () => {
    const source = createPictureSource(readSettings, () => null, photo)
    const page = createTarget()
    source.drawFrame(page, 1000)
    source.restart()
    source.drawFrame(page, 1030)
    // The browser's time for an animation frame can be before the restart
    source.drawFrame(page, 1025)
    source.drawFrame(page, 1071)
    expect(readSettings).toHaveBeenCalledTimes(2)

    source.drawFrame(page, 1072)
    expect(readSettings).toHaveBeenCalledTimes(3)
  })

  it('creates every canvas before the first frame', () => {
    const source = createPictureSource(readSettings, () => null, photo)
    const target = createTarget()
    createElement.mockClear()

    source.drawFrame(target, 0)
    source.drawFrame(target, 50)

    expect(createElement).not.toHaveBeenCalled()
  })

  it('restarts with new canvases, also within the same animation frame', () => {
    const source = createPictureSource(readSettings, () => null, photo)
    const target = createTarget()
    source.drawFrame(target, 10)
    createElement.mockClear()

    source.restart()
    source.drawFrame(target, 10)

    expect(createElement).toHaveBeenCalled()
    expect(readSettings).toHaveBeenCalledTimes(2)
  })

  it('creates new canvases once after drawing has failed for a while', () => {
    const source = createPictureSource(readSettings, () => null, photo)
    const target = createTarget()
    createElement.mockClear()
    source.restart()
    const canvasesPerStart = createElement.mock.calls.length
    createElement.mockClear()

    brokenCanvases = true
    for (let i = 0; i < 20; i++) {
      expect(() => source.drawFrame(target, i * 50)).toThrow('canvas lost')
    }
    brokenCanvases = false
    source.drawFrame(target, 1000)
    readSettings.mockClear()
    source.drawFrame(target, 1050)

    expect(readSettings).toHaveBeenCalledTimes(1)
    expect(createElement).toHaveBeenCalledTimes(canvasesPerStart)
  })

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])(
    'fails to restart if only %i contexts are available',
    (count) => {
      const source = createPictureSource(readSettings, () => null, photo)
      availableContexts = count

      expect(() => source.restart()).toThrow(
        'Cannot create a 2D canvas context'
      )
    }
  )
})
