import { describe, expect, it } from 'vitest'
import { borrowing } from './borrow'
import type { Target } from './targets'

const target = (): Target => ({
  texture: {},
  framebuffer: {},
  width: 1,
  height: 1,
})

function lender() {
  const released: Target[] = []
  const release = (...targets: Target[]) => released.push(...targets)
  return { released, release }
}

describe('borrowing', () => {
  it('gives back every borrowed target afterwards, and only then', () => {
    const { released, release } = lender()
    const [a, b] = [target(), target()]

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
    const a = target()

    expect(() =>
      borrowing(release, (borrow) => {
        borrow(a)
        throw new Error('bad shape')
      })
    ).toThrow('bad shape')
    expect(released).toEqual([a])
  })
})
