import { describe, expect, it } from 'vitest'
import { blurred } from './blur'
import type { Uniforms } from './pass'
import type { Target, Targets } from './targets'

function target(width: number, height: number): Target {
  return { texture: {}, framebuffer: {}, width, height }
}

/** Blurs a picture with passes that only write down what they were given. */
function blur(sigma: number) {
  const passes: { to: Target | null; values: Uniforms }[] = []
  const targets: Targets = { take: target, release: () => {} }
  const source = target(64, 32)
  const result = blurred(
    (_fragment, to, values) => passes.push({ to, values }),
    targets,
    source,
    sigma
  )
  return { passes, source, result }
}

describe('blurred', () => {
  it.each([0, 0.001])('copies the source for a sigma of %d', (sigma) => {
    const { passes, source, result } = blur(sigma)

    expect(passes).toEqual([{ to: result, values: { a: source } }])
    expect(result).not.toBe(source)
    expect([result.width, result.height]).toEqual([64, 32])
  })

  it('blurs sideways and downwards for a larger sigma', () => {
    const { passes } = blur(2)

    expect(passes.map((p) => p.values.sigma)).toEqual([2, 2])
  })

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses a sigma of %d',
    (sigma) => {
      expect(() => blur(sigma)).toThrow('sigma')
    }
  )
})
