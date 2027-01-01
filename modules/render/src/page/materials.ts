import type { Paper, Press } from '@videocontrol/animation'
import { sparing } from '@/page/sparing'

/** What an animation draws with, which catches what would go wrong in silence. */
export interface Materials {
  readonly paper: Paper
  readonly press: Press
  /** Has the animation draw a whole picture, and returns it. */
  picture(draw: () => void): OffscreenCanvas
}

/** Makes something when it is first needed. */
function once<T>(make: () => T): () => T {
  let made: { value: T } | undefined
  return () => (made ??= { value: make() }).value
}

/** Each material is made only for an animation that uses it. */
export function createMaterials(make: {
  paper(): Paper
  press(): Press
}): Materials {
  const paper = once(() => sparing(make.paper()))
  const press = once(make.press)
  let begun: { readonly canvas: OffscreenCanvas } | undefined
  const current = () => begun

  function begin(material: { readonly canvas: OffscreenCanvas }) {
    if (begun && begun !== material) {
      throw new Error('A picture is made with the paper or the press, not both')
    }
    begun = material
  }

  /** Else it would draw on a picture that is not shown. */
  function drawing<T extends { readonly canvas: OffscreenCanvas }>(
    material: T
  ): T {
    if (begun !== material) {
      throw new Error('Start the picture with begin() of what you draw with')
    }
    return material
  }

  return {
    paper: {
      glowingDisc: (...args) => drawing(paper()).glowingDisc(...args),
      sheet: (...args) => drawing(paper()).sheet(...args),
      letters: (...args) => drawing(paper()).letters(...args),
      begin(...args) {
        begin(paper())
        paper().begin(...args)
      },
      get canvas() {
        return paper().canvas
      },
    },
    press: {
      engrave: (...args) => press().engrave(...args),
      picture: (...args) => drawing(press()).picture(...args),
      print: (...args) => drawing(press()).print(...args),
      ink: (...args) => drawing(press()).ink(...args),
      veil: (...args) => drawing(press()).veil(...args),
      begin(...args) {
        begin(press())
        press().begin(...args)
      },
      get canvas() {
        return press().canvas
      },
    },
    picture(draw) {
      begun = undefined
      draw()
      // The picture before would show, and that depends on the order
      const material = current()
      if (!material) {
        throw new Error('The animation drew nothing: it needs begin()')
      }
      return material.canvas
    },
  }
}
