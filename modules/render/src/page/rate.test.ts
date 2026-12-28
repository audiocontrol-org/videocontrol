import { describe, expect, it } from 'vitest'
import { createRate } from '@/page/rate'

describe('createRate', () => {
  it('counts the pictures of the last two seconds', () => {
    const rate = createRate()
    rate.start(1000)
    for (let t = 1100; t <= 6000; t += 100) rate.add(t)
    expect(rate.perSecond(6000)).toBe(10)
    // Nothing for a second, so half as many
    expect(rate.perSecond(7000)).toBe(5)
    expect(rate.perSecond(9000)).toBe(0)
  })

  it('says nothing before it has seen enough', () => {
    const rate = createRate()
    expect(rate.perSecond(0)).toBeUndefined()
    rate.start(1000)
    rate.add(1010)
    expect(rate.perSecond(1020)).toBeUndefined()
    rate.add(1500)
    expect(rate.perSecond(2000)).toBe(2)
  })

  it('forgets what was before a new start', () => {
    const rate = createRate()
    rate.start(0)
    for (let t = 0; t < 2000; t += 20) rate.add(t)
    rate.start(2000)
    expect(rate.perSecond(3000)).toBe(0)
  })
})
