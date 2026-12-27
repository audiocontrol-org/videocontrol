import { describe, expect, it } from 'vitest'
import { borrowing } from './borrow'
import { createFakeTarget } from './target.fakes'
import type { Target } from './targets'

function lender() {
  const released: Target[] = []
  const release = (...targets: Target[]) => released.push(...targets)
  return { released, release }
}

describe('borrowing', () => {
  it('gives back every borrowed target afterwards, and only then', () => {
    const { released, release } = lender()
    const [a, b] = [createFakeTarget(), createFakeTarget()]

    const result = borrowing(release, (borrow) => {
      expect(borrow(a)).toBe(a)
      borrow(b)
      expect(released).toEqual([])
      return 'drawn'
    })

    expect(result).toBe('drawn')
    expect(released).toEqual([a, b])
  })

  it('gives them back after an error, and passes the error on', () => {
    const { released, release } = lender()
    const a = createFakeTarget()

    expect(() =>
      borrowing(release, (borrow) => {
        borrow(a)
        throw new Error('bad shape')
      })
    ).toThrow('bad shape')
    expect(released).toEqual([a])
  })
})
