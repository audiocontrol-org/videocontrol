import { expect, it } from 'vitest'
import { SPACE_WIDTH } from '../space'
import { below } from './below'

it('follows the edge past both sides, and closes under the picture', () => {
  const shape = below((x) => 300 + x / 10)
  if (!('poly' in shape)) throw new Error('below() gave no outline')
  const edge = shape.poly.slice(0, -2)
  const [right, left] = shape.poly.slice(-2)

  expect(edge[0]).toEqual([-40, 296])
  expect(edge[1]).toEqual([-32, 296.8])
  expect(edge.at(-1)).toEqual([SPACE_WIDTH + 40, 432])
  expect(edge).toHaveLength(171)

  // The lowest picture that it has to cover is 9 wide and 16 high
  expect(right[0]).toBe(SPACE_WIDTH + 40)
  expect(left[0]).toBe(-40)
  expect(right[1]).toBe(left[1])
  expect(left[1]).toBeGreaterThan((SPACE_WIDTH * 16) / 9)
})
