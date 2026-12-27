import { describe, expect, it } from 'vitest'
import { FIRST_VIEW, parseView } from '@/page/saved'

describe('parseView', () => {
  it('starts at half size, at the beginning', () => {
    expect(parseView(null)).toEqual(FIRST_VIEW)
    expect(FIRST_VIEW).toEqual({
      seconds: 0,
      playing: false,
      scale: 0.5,
      exact: false,
    })
  })

  it('reads what was saved', () => {
    const view = { seconds: 82.6, playing: true, scale: 1, exact: true }
    expect(parseView(JSON.stringify(view))).toEqual(view)
  })

  it.each([
    '{}',
    '[]',
    '{"seconds":"1","playing":true,"scale":1,"exact":true}',
    '{"seconds":1,"playing":true,"scale":3,"exact":true}',
  ])('refuses %s', (text) => {
    expect(() => parseView(text)).toThrow('The saved view is not usable')
  })
})
