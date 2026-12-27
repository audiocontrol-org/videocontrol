import { describe, expect, it, vi } from 'vitest'
import { createFrameRequester } from './frameRequester'
import type { TimerRequest } from './frameRequester'

function setup() {
  const animationFrames = new Map<number, (timestamp: number) => void>()
  const timers: TimerRequest[] = []
  const isHidden = vi.fn(() => false)
  let frameId = 0
  const requester = createFrameRequester({
    requestAnimationFrame: (callback) => {
      animationFrames.set(++frameId, callback)
      return frameId
    },
    cancelAnimationFrame: (id) => {
      animationFrames.delete(id)
    },
    requestTimer: (request) => {
      timers.push(request)
    },
    now: () => 77,
    isHidden,
  })
  return {
    ...requester,
    timers,
    isHidden,
    animationFrames,
    runAnimationFrame: (timestamp: number) => {
      const callbacks = [...animationFrames.values()]
      animationFrames.clear()
      callbacks.forEach((callback) => callback(timestamp))
    },
  }
}

describe('frame requester', () => {
  it('uses the animation frame if it comes first, and only that', () => {
    const t = setup()
    const callback = vi.fn()
    const id = t.requestFrame(callback)
    t.runAnimationFrame(16)
    t.onTimer(id)
    expect(callback.mock.calls).toEqual([[16]])
  })

  it('uses the timer if no animation frame comes, and only that', () => {
    const t = setup()
    const callback = vi.fn()
    const id = t.requestFrame(callback)
    t.onTimer(id)
    t.runAnimationFrame(100)
    expect(callback.mock.calls).toEqual([[77]])
  })

  it('goes on at more than 24 frames per second in a hidden page', () => {
    const t = setup()
    t.isHidden.mockReturnValue(true)
    const callback = vi.fn(() => {
      t.requestFrame(callback)
    })
    t.requestFrame(callback)
    for (let i = 0; i < 10; i++) t.onTimer(t.timers[i].id)

    expect(callback).toHaveBeenCalledTimes(10)
    for (const { delay } of t.timers) expect(delay).toBeLessThan(1000 / 48)
    expect(t.animationFrames.size).toBe(1)
  })

  it('ignores the timer of an earlier request, and a cancelled request', () => {
    const t = setup()
    const callback = vi.fn()
    const first = t.requestFrame(() => {})
    t.runAnimationFrame(16)
    const second = t.requestFrame(callback)
    t.onTimer(first)
    expect(callback).not.toHaveBeenCalled()

    t.cancelFrame(second)
    t.onTimer(second)
    t.runAnimationFrame(33)
    expect(callback).not.toHaveBeenCalled()
  })
})
