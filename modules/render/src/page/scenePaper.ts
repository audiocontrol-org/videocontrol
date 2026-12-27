import type { Paper } from '@videocontrol/scene'

/** The paper of a scene, which catches what would go wrong in silence. */
export interface ScenePaper {
  readonly paper: Paper
  /** Has the scene draw a whole picture, and returns it. */
  picture(draw: () => void): OffscreenCanvas
}

/** Fonts are the names of the families that the scene has files for. */
export function createScenePaper(
  paper: Paper,
  fonts: readonly string[]
): ScenePaper {
  let begun = false
  return {
    paper: {
      glowingDisc: paper.glowingDisc,
      sheet: paper.sheet,
      begin(background, lamp, touch) {
        paper.begin(background, lamp, touch)
        begun = true
      },
      letters(shape, look, letters) {
        // Another font would come from this computer, or be a replacement
        if (!fonts.includes(look.font)) {
          throw new Error(
            `The font "${look.font}" is not in the files of the scene`
          )
        }
        paper.letters(shape, look, letters)
      },
      get canvas() {
        return paper.canvas
      },
    },
    picture(draw) {
      begun = false
      draw()
      // The picture before would show, and that depends on the order
      if (!begun) throw new Error('The scene drew nothing: it needs begin()')
      return paper.canvas
    },
  }
}
