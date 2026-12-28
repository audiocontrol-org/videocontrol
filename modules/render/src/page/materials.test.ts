import type { LetterLook, Paper, Press } from '@videocontrol/scene'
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
  it('passes on what the scene draws', () => {
    const { inner, paper, picture } = setup()
    const draw = () => paper.begin('#000000', LAMP, 3)
    expect(() => picture(draw)).toThrow('the canvas of the paper was read')
    expect(inner.paper.begin).toHaveBeenCalledWith('#000000', LAMP, 3)
    paper.letters({ poly: [] }, LOOK, [])
    expect(inner.paper.letters).toHaveBeenCalledWith({ poly: [] }, LOOK, [])
  })

  it('shows the picture of the press when the scene used the press', () => {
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
})
