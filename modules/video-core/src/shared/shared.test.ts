import { describe, expect, it, vi } from 'vitest'
import {
  createEventEmitter,
  errorMessage,
  formatElapsedTime,
  get2dContext,
  toError,
} from './index'

describe('errors', () => {
  it('keeps an Error and wraps anything else', () => {
    const error = new Error('no codec')
    expect(toError(error)).toBe(error)
    expect(toError('no codec')).toEqual(error)
    expect(errorMessage(error)).toBe('no codec')
    expect(errorMessage(404)).toBe('404')
  })
})

describe('formatElapsedTime', () => {
  it.each([
    [0, '00:00'],
    [9, '00:09'],
    [59.9, '00:59'],
    [75, '01:15'],
    [119.5, '01:59'],
    [6000, '100:00'],
  ])('formats %d seconds as %s', (seconds, text) => {
    expect(formatElapsedTime(seconds)).toBe(text)
  })
})

describe('get2dContext', () => {
  it('says what needed the missing context', () => {
    const canvas = document.createElement('canvas')
    canvas.getContext = () => null

    expect(() => get2dContext(canvas, 'the test')).toThrow(
      'Cannot create a 2D canvas context for the test'
    )
  })

  it('takes an offscreen canvas too', () => {
    const canvas: Pick<OffscreenCanvas, 'getContext'> = {
      getContext: () => null,
    }

    expect(() => get2dContext(canvas, 'an offscreen test')).toThrow(
      'Cannot create a 2D canvas context for an offscreen test'
    )
  })
})

describe('createEventEmitter', () => {
  function setup() {
    const events = createEventEmitter<{ count: number; end: void }>()
    const onCount = vi.fn()
    const unsubscribe = events.on('count', onCount)
    return { events, onCount, unsubscribe }
  }

  it('calls only the listeners of the event, with its data', () => {
    const { events, onCount } = setup()
    const onEnd = vi.fn()
    events.on('end', onEnd)

    events.emit('count', 3)

    expect(onCount.mock.calls).toEqual([[3]])
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('accepts events with the names of object properties', () => {
    const events = createEventEmitter<{ constructor: number }>()
    const listener = vi.fn()

    events.emit('constructor', 1)
    events.on('constructor', listener)
    events.emit('constructor', 2)

    expect(listener.mock.calls).toEqual([[2]])
  })

  it.each<[string, (t: ReturnType<typeof setup>) => void]>([
    ['the returned function', (t) => t.unsubscribe()],
    ['off()', (t) => t.events.off('count', t.onCount)],
    ['clear()', (t) => t.events.clear()],
  ])('stops calling a listener after %s', (_name, remove) => {
    const t = setup()
    remove(t)
    t.events.emit('count', 3)
    expect(t.onCount).not.toHaveBeenCalled()
  })
})
