import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createRecordingDocument,
  createTarget,
  type RecordingDocument,
} from '../../canvas/canvas.fakes'
import { choose } from '../effect'
import { warmPrint, wholePixels } from './warmPrint'

let page: RecordingDocument

beforeEach(() => {
  page = createRecordingDocument()
  vi.stubGlobal('document', page.document)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const AREA = { x: 0, y: 0, width: 320, height: 180 }
const MOMENT = { frame: 0, time: 0 }

function draw(strength: number, time = 0): void {
  const picture = document.createElement('canvas')
  picture.width = 320
  picture.height = 180
  const target = createTarget()
  target.canvas.width = 320
  target.canvas.height = 180
  page.clear()
  const apply = choose(warmPrint, { strength }).create(1)
  apply(target, picture, AREA, { ...MOMENT, time })
}

describe('warmPrint', () => {
  // There is no WebGL here, so any use of it would fail
  it('only copies the picture at a strength of 0', () => {
    draw(0)

    const drawn = page.calls().filter((call) => call.includes('drawImage'))
    expect(drawn).toEqual(['1 drawImage ["canvas 0",0,0]'])
  })

  it.each([-0.1, Number.NaN, Infinity])('refuses a strength of %f', (wrong) => {
    expect(() => draw(wrong)).toThrow('strength must be 0 or more')
  })

  it('refuses a time that is no number', () => {
    expect(() => draw(0, Number.NaN)).toThrow('time must be')
  })

  it('has a strength of 0.55 by default', () => {
    expect(warmPrint.defaults).toEqual({ strength: 0.55 })
  })
})

describe('wholePixels', () => {
  const picture = { width: 100, height: 50 }

  it('covers an area with whole pixels of the picture', () => {
    const area = { x: 10.4, y: -2, width: 20.2, height: 60 }

    expect(wholePixels(area, picture)).toEqual({
      x: 10,
      y: 0,
      width: 21,
      height: 50,
    })
  })

  it('refuses an area outside the picture', () => {
    const area = { x: 100, y: 0, width: 5, height: 5 }

    expect(() => wholePixels(area, picture)).toThrow('area')
  })
})
