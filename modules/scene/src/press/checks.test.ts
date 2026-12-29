import { describe, expect, it } from 'vitest'
import { checkAreas, checkPictureLook, checkSpan, MOST_PANES } from './checks'
import type { Area, Pane, PictureLook } from './types'

const PANE: Pane = { x: 1, y: 2, color: '#ff0000', tone: 1, glass: 0, light: 2 }
const LOOK: PictureLook = {
  daylight: { x: 0, y: 0, reach: 100, base: 0, clouds: -5 },
  box: { left: 0, top: 0, right: 10, bottom: 10 },
  ink: 1,
  spill: 0,
  lift: 0,
}
const area = (count: number): Area => ({
  shapes: [],
  panes: Array.from({ length: count }, () => PANE),
})

describe('checkAreas', () => {
  it('accepts as many panes as can be told apart', () => {
    expect(() => checkAreas([area(MOST_PANES)])).not.toThrow()
  })

  it('refuses more, also when they are in several areas', () => {
    const both = [area(MOST_PANES - 1), area(2)]
    expect(() => checkAreas(both)).toThrow('have 2049 panes together')
  })

  it('refuses an area without panes', () => {
    expect(() => checkAreas([area(1), area(0)])).toThrow('at least one pane')
  })

  it('refuses a shape with a wrong number', () => {
    const wrong = { ...area(1), shapes: [{ poly: [[0, NaN]] as const }] }
    expect(() => checkAreas([wrong])).toThrow('polygon point')
  })

  it.each<[string, Partial<Pane>]>([
    ['pane x', { x: NaN }],
    ['pane y', { y: Infinity }],
    ['tone', { tone: 1.1 }],
    ['glass', { glass: 3 }],
    ['glass', { glass: -0.1 }],
    ['light', { light: NaN }],
    ['light', { light: -1 }],
  ])('names the %s of %j', (name, wrong) => {
    const panes = [{ ...PANE, ...wrong }]
    expect(() => checkAreas([{ shapes: [], panes }])).toThrow(name)
  })
})

describe('checkPictureLook', () => {
  it('accepts a look with a box and without', () => {
    expect(() => checkPictureLook(LOOK)).not.toThrow()
    expect(() => checkPictureLook({ ...LOOK, box: undefined })).not.toThrow()
  })

  const daylight = (wrong: Partial<PictureLook['daylight']>) => ({
    daylight: { ...LOOK.daylight, ...wrong },
  })
  it.each<[string, Partial<PictureLook>]>([
    ['daylight x', daylight({ x: NaN })],
    ['daylight y', daylight({ y: NaN })],
    ['daylight reach', daylight({ reach: 0 })],
    ['daylight base', daylight({ base: -1 })],
    ['daylight clouds', daylight({ clouds: NaN })],
    ['left and right', { box: { left: 5, top: 0, right: 5, bottom: 9 } }],
    ['top and bottom', { box: { left: 0, top: 9, right: 5, bottom: 1 } }],
    ['ink', { ink: 2 }],
    ['spill', { spill: NaN }],
    ['lift', { lift: -1 }],
  ])('names the %s of %j', (name, wrong) => {
    expect(() => checkPictureLook({ ...LOOK, ...wrong })).toThrow(name)
  })
})

describe('checkSpan', () => {
  it('accepts only two finite places that go up', () => {
    expect(() => checkSpan(-5, 720, 'heights')).not.toThrow()
    for (const [from, to] of [
      [3, 3],
      [4, 3],
      [NaN, 3],
      [3, Infinity],
    ]) {
      expect(() => checkSpan(from, to, 'heights')).toThrow('heights')
    }
  })
})
