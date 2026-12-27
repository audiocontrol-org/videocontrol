import type { LetterLook, Paper } from '@videocontrol/scene'
import { describe, expect, it, vi } from 'vitest'
import { createScenePaper } from '@/page/scenePaper'

const LAMP = { x: 0, y: 0, reach: 1, power: 1, tint: [0, 0, 0] } as const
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
      throw new Error('the canvas was read')
    },
  } satisfies Paper
  return { inner: paper, ...createScenePaper(paper, ['Known']) }
}

describe('createScenePaper', () => {
  it('passes on what the scene draws', () => {
    const { inner, paper, picture } = setup()
    const draw = () => paper.begin('#000000', LAMP, 3)
    expect(() => picture(draw)).toThrow('the canvas was read')
    expect(inner.begin).toHaveBeenCalledWith('#000000', LAMP, 3)
    paper.letters({ poly: [] }, LOOK, [])
    expect(inner.letters).toHaveBeenCalledWith({ poly: [] }, LOOK, [])
  })

  it('refuses a picture that was not begun, also after one that was', () => {
    const { paper, picture } = setup()
    expect(() => picture(() => paper.begin('#000000', LAMP, 0))).toThrow()
    expect(() => picture(() => undefined)).toThrow('it needs begin()')
  })

  it('refuses a font that the scene has no file for', () => {
    const { inner, paper } = setup()
    const other = { ...LOOK, font: 'Arial' }
    expect(() => paper.letters({ poly: [] }, other, [])).toThrow('"Arial"')
    expect(inner.letters).not.toHaveBeenCalled()
  })
})
