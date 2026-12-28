import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { settledWithin, within } from '@/limit'

const never = new Promise<never>(() => undefined)

describe('within', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('gives the result or the error of the work, and leaves no timer', async () => {
    await expect(within(1000, 'x', Promise.resolve(7))).resolves.toBe(7)
    const failed = within(1000, 'x', Promise.reject(new Error('it broke')))
    await expect(failed).rejects.toThrow('it broke')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('names what took too long, and not before', async () => {
    const ended = vi.fn()
    const work = within(120_000, 'The browser was not started', never)
    work.catch(ended)
    await vi.advanceTimersByTimeAsync(119_999)
    expect(ended).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await expect(work).rejects.toThrow(
      /^The browser was not started after 120 s$/
    )
  })

  it('can also only tell that it is not done', async () => {
    const settled = settledWithin(never, 1000)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(settled).resolves.toBe(false)
  })
})
