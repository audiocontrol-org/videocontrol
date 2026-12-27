import { describe, expect, it } from 'vitest'
import { checkedLamp, checkedLook, checkShape } from './checks'
import type { Lamp, Shape } from './types'

const LAMP: Lamp = { x: 1, y: 2, reach: 400, power: 0.9, tint: [0, 0, 0] }
const LOOK = { color: '#FF0000', lift: 1, glow: 1 }

describe('checkedLamp', () => {
  it('accepts a lamp without power', () => {
    expect(checkedLamp({ ...LAMP, power: 0 })).toEqual({ ...LAMP, power: 0 })
  })

  it.each<[string, Partial<Lamp>]>([
    ['lamp reach', { reach: 0 }],
    ['lamp reach', { reach: -5 }],
    ['lamp power', { power: -1 }],
    ['lamp power', { power: Number.NaN }],
  ])('names the %s of %j', (name, wrong) => {
    expect(() => checkedLamp({ ...LAMP, ...wrong })).toThrow(name)
  })
})

describe('checkedLook', () => {
  it('reads the color and accepts a sheet that lies flat', () => {
    expect(checkedLook({ ...LOOK, lift: 0, glow: 0 })).toEqual({
      colour: [1, 0, 0],
      lift: 0,
      glow: 0,
    })
  })

  it.each<[string, Partial<typeof LOOK>]>([
    ['lift', { lift: -1 }],
    ['lift', { lift: Number.NaN }],
    ['glow', { glow: -0.5 }],
    ['glow', { glow: Number.POSITIVE_INFINITY }],
    ['"red"', { color: 'red' }],
  ])('names %s in %j', (name, wrong) => {
    expect(() => checkedLook({ ...LOOK, ...wrong })).toThrow(name)
  })
})

describe('checkShape', () => {
  it('accepts polygons, and limbs that end in a point', () => {
    expect(() => checkShape({ poly: [[0, 0]] })).not.toThrow()
    expect(() => checkShape({ limbs: [[0, 0, 5, 5, 3, 0]] })).not.toThrow()
  })

  it.each<Shape>([
    { limbs: [[0, 0, 5, 5, -3, 1]] },
    {
      limbs: [
        [0, 0, 5, 5, 3, 1],
        [0, 0, 5, 5, 3, -3],
      ],
    },
    { limbs: [[0, 0, 5, 5, Number.NaN, 1]] },
  ])('names a limb width that cannot be drawn', (shape) => {
    expect(() => checkShape(shape)).toThrow('limb width')
  })
})
