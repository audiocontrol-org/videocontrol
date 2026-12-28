import type { Paper } from '@videocontrol/scene'

/** The paper of a scene, which catches what would go wrong in silence. */
export interface ScenePaper {
  readonly paper: Paper
  /** Has the scene draw a whole picture, and returns it. */
  picture(draw: () => void): OffscreenCanvas
}

export function createScenePaper(paper: Paper): ScenePaper {
  let begun = false
  return {
    paper: {
      glowingDisc: paper.glowingDisc,
      sheet: paper.sheet,
      letters: paper.letters,
      begin(background, lamp, touch) {
        paper.begin(background, lamp, touch)
        begun = true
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
