import { describe, expect, it, vi } from 'vitest'
import { createTarget, useRecordingPage } from '../canvas/canvas.fakes'
import { coveringPixels, ontoArea, wholePixels } from './area'

const page = useRecordingPage()
const PICTURE = { width: 100, height: 50 }

describe('coveringPixels', () => {
  it('covers an area with whole pixels', () => {
    const area = { x: 10.4, y: -2.5, width: 20.2, height: 60 }

    expect(coveringPixels(area)).toEqual({
      x: 10,
      y: -3,
      width: 21,
      height: 61,
    })
  })
})

describe('wholePixels', () => {
  it('keeps the whole pixels on the picture', () => {
    const area = { x: 10.4, y: -2, width: 100, height: 60 }

    expect(wholePixels(area, PICTURE)).toEqual({
      x: 10,
      y: 0,
      width: 90,
      height: 50,
    })
  })

  it('cuts off what is left of the picture', () => {
    const area = { x: -3.6, y: 1, width: 10, height: 2 }

    expect(wholePixels(area, PICTURE)).toEqual({
      x: 0,
      y: 1,
      width: 7,
      height: 2,
    })
  })

  it('refuses an area outside the picture', () => {
    const area = { x: 100, y: 0, width: 5, height: 5 }

    expect(() => wholePixels(area, PICTURE)).toThrow('area')
  })
})

describe('ontoArea', () => {
  it('clips to the area before it draws', () => {
    const target = createTarget(PICTURE)
    const draw = vi.fn(() => target.stroke())
    page.clear()

    ontoArea(target, PICTURE, { x: 1, y: 2, width: 3, height: 4 }, draw)

    const names = page.calls().map((call) => call.replace(/^\d+ /, ''))
    expect(names.slice(-5)).toEqual([
      'beginPath []',
      'rect [1,2,3,4]',
      'clip []',
      'stroke []',
      'restore []',
    ])
  })
})
