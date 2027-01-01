import type { LetterLook, Paper, Press } from '@videocontrol/animation'
import { describe, expect, it, vi } from 'vitest'
import { createMaterials } from '@/page/materials'

const LAMP = { x: 0, y: 0, reach: 1, power: 1, tint: [0, 0, 0] } as const
const NEWS = { color: '#cccccc', light: 1, touch: 0 }
const LOOK: LetterLook = {
  color: '#000000',
  light: [1, 1, 1],
  font: 'Known',
  size: 10,
}

function setup() {
  const paper = {
    begin: vi.fn(),
    glowingDisc: vi.fn(),
    sheet: vi.fn(),
    letters: vi.fn(),
    get canvas(): OffscreenCanvas {
      throw new Error('the canvas of the paper was read')
    },
  } satisfies Paper
  const press = {
    begin: vi.fn(),
    picture: vi.fn(),
    engrave: vi.fn(),
    print: vi.fn(),
    ink: vi.fn(),
    veil: vi.fn(),
    get canvas(): OffscreenCanvas {
      throw new Error('the canvas of the press was read')
    },
  } satisfies Press
  const make = { paper: vi.fn(() => paper), press: vi.fn(() => press) }
  return { inner: { paper, press }, make, ...createMaterials(make) }
}

describe('createMaterials', () => {
  it('passes on what the animation draws', () => {
    const { inner, paper, picture } = setup()
    const draw = () => paper.begin('#000000', LAMP, 3)
    expect(() => picture(draw)).toThrow('the canvas of the paper was read')
    expect(inner.paper.begin).toHaveBeenCalledWith('#000000', LAMP, 3)
    paper.letters({ poly: [] }, LOOK, [])
    expect(inner.paper.letters).toHaveBeenCalledWith({ poly: [] }, LOOK, [])
  })

  it('has the paper draw a picture only once that stays the same', () => {
    const { inner, paper, picture } = setup()
    const draw = () => paper.begin('#000000', LAMP, 3)
    expect(() => picture(draw)).toThrow('the canvas of the paper was read')
    expect(() => picture(draw)).toThrow('the canvas of the paper was read')
    expect(inner.paper.begin).toHaveBeenCalledTimes(1)
  })

  it('shows the picture of the press when the animation used the press', () => {
    const { inner, press, picture } = setup()
    const draw = () => press.begin(NEWS)
    expect(() => picture(draw)).toThrow('the canvas of the press was read')
    expect(inner.press.begin).toHaveBeenCalledWith(NEWS)
  })

  it('makes a material once, and only when it is used', () => {
    const { make, press } = setup()
    expect(make.press).not.toHaveBeenCalled()
    press.begin(NEWS)
    press.veil('#000000', 1, 0, 1)
    expect(make.press).toHaveBeenCalledTimes(1)
    expect(make.paper).not.toHaveBeenCalled()
  })

  it('refuses a picture that was not begun, also after one that was', () => {
    const { paper, picture } = setup()
    expect(() => picture(() => paper.begin('#000000', LAMP, 0))).toThrow()
    expect(() => picture(() => undefined)).toThrow('it needs begin()')
  })

  it('refuses both materials in one picture', () => {
    const { paper, press, picture } = setup()
    const both = () => {
      paper.begin('#000000', LAMP, 0)
      press.begin(NEWS)
    }
    expect(() => picture(both)).toThrow('not both')
  })

  it('refuses to draw with a material that this picture did not begin', () => {
    const { inner, paper, press, picture } = setup()
    expect(() => picture(() => paper.begin('#000000', LAMP, 0))).toThrow()
    const mixed = () => {
      press.begin(NEWS)
      paper.glowingDisc(5, '#ffffff')
    }
    expect(() => picture(mixed)).toThrow('Start the picture with begin()')
    expect(inner.paper.glowingDisc).not.toHaveBeenCalled()
    expect(() => picture(() => press.veil('#000000', 1, 0, 1))).toThrow('begin')
    expect(inner.press.veil).not.toHaveBeenCalled()
  })

  it('says what a picture is made of, and lays nothing for that', () => {
    const { inner, paper, laid } = setup()
    const at = (radius: number) => () => {
      paper.begin('#000000', LAMP, 0)
      paper.glowingDisc(radius, '#ffffff')
    }
    const five = laid(at(5))
    expect(five).toBe(laid(at(5)))
    expect(five).not.toBe(laid(at(6)))
    expect(five).not.toBe(laid(() => paper.begin('#000000', LAMP, 0)))
    expect(inner.paper.begin).not.toHaveBeenCalled()
    expect(inner.paper.glowingDisc).not.toHaveBeenCalled()
    at(5)()
    expect(inner.paper.glowingDisc).toHaveBeenCalledWith(5, '#ffffff')
  })

  it('cannot say what a picture is made of that only drawing can tell', () => {
    const { paper, press, laid } = setup()
    const begin = () => paper.begin('#000000', LAMP, 0)
    expect(laid(() => press.begin(NEWS))).toBeUndefined()
    expect(laid(() => undefined)).toBeUndefined()
    expect(laid(() => paper.glowingDisc(5, '#ffffff'))).toBeUndefined()
    const reading = () => {
      begin()
      void paper.canvas
    }
    expect(laid(reading)).toBeUndefined()
    const failing = () => {
      begin()
      throw new Error('a mistake in the animation')
    }
    expect(laid(failing)).toBeUndefined()
    expect(laid(begin)).toBeDefined()
  })

  it('engraves before any picture is begun', () => {
    const { inner, press } = setup()
    press.engrave(() => undefined)
    expect(inner.press.engrave).toHaveBeenCalledTimes(1)
  })
})
