import { describe, expect, it, vi } from 'vitest'
import {
  createPicture,
  createTarget,
  SMALL,
  useRecordingPage,
} from '../../canvas/canvas.fakes'
import { choose } from '../effect'
import { keepOne } from './bench'
import { warmPrint } from './warmPrint'

const page = useRecordingPage()

const AREA = { x: 0, y: 0, width: 320, height: 180 }
const MOMENT = { frame: 0, time: 0 }

function draw(strength: number, time = 0): void {
  const picture = createPicture()
  const target = createTarget(SMALL)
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

describe('keepOne', () => {
  const small = { width: 2, height: 1 }
  const large = { width: 4, height: 2 }

  function setUp() {
    const close = vi.fn()
    const make = vi.fn((width: number, height: number) => ({
      canvas: { width, height },
      close,
    }))
    return { close, make, get: keepOne(make) }
  }

  it('makes one for a size, and closes it for another size', () => {
    const { close, make, get } = setUp()

    expect(get(small)).toBe(get(small))
    expect(close).not.toHaveBeenCalled()
    expect(get(large).canvas).toEqual(large)
    expect(close).toHaveBeenCalledTimes(1)
    expect(make).toHaveBeenCalledTimes(2)
  })

  it('gives nothing closed after a new size could not be made', () => {
    const { close, make, get } = setUp()
    const first = get(small)
    make.mockImplementationOnce(() => {
      throw new Error('no context')
    })

    expect(() => get(large)).toThrow('no context')
    expect(get(small)).not.toBe(first)
    expect(close).toHaveBeenCalledTimes(1)
  })
})
