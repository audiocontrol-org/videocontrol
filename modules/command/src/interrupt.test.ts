import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ECHO, PATIENCE, watchInterrupts } from './interrupt'

describe('watchInterrupts', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  function setup() {
    const signals = new EventEmitter()
    const exit = vi.fn()
    const interrupt = watchInterrupts({
      on: (name, listener) => signals.on(name, listener),
      exit,
    })
    return { signals, exit, interrupt }
  }

  it.each([
    ['SIGHUP', 129],
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ])('asks to stop on %s, with status %d', (name, status) => {
    const { signals, exit, interrupt } = setup()
    expect(interrupt.stop.aborted).toBe(false)
    expect(interrupt.status()).toBeUndefined()
    signals.emit(name)
    expect(interrupt.stop.aborted).toBe(true)
    expect(interrupt.status()).toBe(status)
    expect(exit).not.toHaveBeenCalled()
  })

  it('ends at once on a second signal, with the status of the first', () => {
    const { signals, exit } = setup()
    signals.emit('SIGINT')
    signals.emit('SIGTERM')
    expect(exit).toHaveBeenCalledWith(130)
  })

  it('takes the same signal shortly after for one, and later for a second', () => {
    const { signals, exit } = setup()
    signals.emit('SIGINT')
    vi.advanceTimersByTime(ECHO - 1)
    signals.emit('SIGINT')
    expect(exit).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    signals.emit('SIGINT')
    expect(exit).toHaveBeenCalledWith(130)
  })

  it('ends when stopping takes too long', () => {
    const { signals, exit } = setup()
    signals.emit('SIGTERM')
    vi.advanceTimersByTime(PATIENCE - 1)
    expect(exit).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(exit).toHaveBeenCalledWith(143)
  })
})
