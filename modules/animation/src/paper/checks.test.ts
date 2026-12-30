import { describe, expect, it } from 'vitest'
import { checkedLamp, checkedLook, checkLettering, checkShape } from './checks'
import type { Lamp, Letter, LetterLook, Shape } from './types'

const LAMP: Lamp = { x: 1, y: 2, reach: 400, power: 0.9, tint: [0, 0, 0] }
const LOOK = { color: '#FF0000', lift: 1, glow: 1 }

describe('checkedLamp', () => {
  it('gives a copy that later changes to the lamp leave alone', () => {
    const tint: [number, number, number] = [0.1, 0.2, 0.3]
    const lamp = { ...LAMP, tint }
    const checked = checkedLamp(lamp)
    lamp.power = -1
    lamp.tint[0] = 7

    expect(checked).toEqual({ ...LAMP, tint: [0.1, 0.2, 0.3] })
  })

  it('accepts a lamp without power', () => {
    expect(checkedLamp({ ...LAMP, power: 0 })).toEqual({ ...LAMP, power: 0 })
  })

  it.each<[string, Partial<Lamp>]>([
    ['lamp reach', { reach: 0 }],
    ['lamp reach', { reach: -5 }],
    ['lamp power', { power: -1 }],
    ['lamp power', { power: Number.NaN }],
    ['lamp x', { x: Number.NaN }],
    ['lamp y', { y: Infinity }],
    ['lamp tint', { tint: [0, 1.5, 0] }],
    ['lamp tint', { tint: [0, 0, Number.NaN] }],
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
    expect(() => checkShape({ poly: [[-40, 7.5]] })).not.toThrow()
    expect(() => checkShape({ limbs: [[-1, 0, 5, 5, 3, 0]] })).not.toThrow()
  })

  type Six = [number, number, number, number, number, number]
  /** A good limb and then one with a wrong number at one of its six places. */
  const limbs = (at: number, value: number): Shape => {
    const wrong: Six = [0, 0, 5, 5, 3, 1]
    wrong[at] = value
    return { limbs: [[0, 0, 5, 5, 3, 1], wrong] }
  }

  it.each<[string, Shape]>([
    [
      'polygon point',
      {
        poly: [
          [0, 0],
          [Number.NaN, 1],
        ],
      },
    ],
    [
      'polygon point',
      {
        poly: [
          [0, 0],
          [1, Infinity],
        ],
      },
    ],
    ['limb end', limbs(0, Number.NaN)],
    ['limb end', limbs(1, Infinity)],
    ['limb end', limbs(2, -Infinity)],
    ['limb end', limbs(3, Number.NaN)],
    ['limb width', limbs(4, -3)],
    ['limb width', limbs(5, -3)],
    ['limb width', limbs(5, Number.NaN)],
  ])('names a %s that cannot be drawn', (name, shape) => {
    expect(() => checkShape(shape)).toThrow(name)
  })
})

describe('checkLettering', () => {
  const look: LetterLook = {
    color: '#000000',
    light: [1, 0.5, 0],
    font: 'Futura',
    size: 40,
  }
  const letter: Letter = { text: 'a', x: -5, y: 0, degrees: -30, light: 0 }

  it('accepts letters that are unlit or fully lit', () => {
    expect(() =>
      checkLettering(look, [letter, { ...letter, light: 1 }])
    ).not.toThrow()
  })

  it.each<[string, Partial<LetterLook>]>([
    ['letter size', { size: -5 }],
    ['letter size', { size: 0 }],
    ['letter size', { size: Number.NaN }],
    ['font', { font: '' }],
    ['font', { font: '  ' }],
    ['light color', { light: [2, 0, 0] }],
    ['light color', { light: [0, Number.NaN, 0] }],
  ])('names the %s of %j', (name, wrong) => {
    expect(() => checkLettering({ ...look, ...wrong }, [letter])).toThrow(name)
  })

  it.each<[string, Partial<Letter>]>([
    ['letter x', { x: Number.NaN }],
    ['letter y', { y: Infinity }],
    ['letter degrees', { degrees: Number.NaN }],
    ['letter light', { light: Number.NaN }],
    ['letter light', { light: -0.1 }],
    ['letter light', { light: 1.1 }],
  ])('names the %s of a later letter', (name, wrong) => {
    expect(() =>
      checkLettering(look, [letter, { ...letter, ...wrong }])
    ).toThrow(name)
  })
})
