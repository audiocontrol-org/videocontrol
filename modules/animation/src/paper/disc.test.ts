import { expect, it } from 'vitest'
import { disc } from './disc'

it('is a limb without a length, as wide as twice its radius', () => {
  expect(disc(30, 40, 5)).toEqual([30, 40, 30, 40, 10, 10])
})
