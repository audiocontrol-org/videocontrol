import type { Paper, Press } from '@videocontrol/scene'

/** What a scene draws with, which catches what would go wrong in silence. */
export interface Materials {
  readonly paper: Paper
  readonly press: Press
  /** Has the scene draw a whole picture, and returns it. */
  picture(draw: () => void): OffscreenCanvas
}

/** Makes something when it is first needed. */
function once<T>(make: () => T): () => T {
  let made: { value: T } | undefined
  return () => (made ??= { value: make() }).value
}

/** Each material is made only for a scene that uses it. */
export function createMaterials(make: {
  paper(): Paper
  press(): Press
}): Materials {
  const paper = once(make.paper)
  const press = once(make.press)
  let begun: { readonly canvas: OffscreenCanvas } | undefined
  const current = () => begun

  function begin(material: { readonly canvas: OffscreenCanvas }) {
    if (begun && begun !== material) {
      throw new Error('A picture is made with the paper or the press, not both')
    }
    begun = material
  }

  return {
    paper: {
      glowingDisc: (...args) => paper().glowingDisc(...args),
      sheet: (...args) => paper().sheet(...args),
      letters: (...args) => paper().letters(...args),
      begin(...args) {
        begin(paper())
        paper().begin(...args)
      },
      get canvas() {
        return paper().canvas
      },
    },
    press: {
      picture: (...args) => press().picture(...args),
      engrave: (...args) => press().engrave(...args),
      print: (...args) => press().print(...args),
      ink: (...args) => press().ink(...args),
      veil: (...args) => press().veil(...args),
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
        throw new Error('The scene drew nothing: it needs begin()')
      }
      return material.canvas
    },
  }
}
