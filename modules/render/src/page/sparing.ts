/** Saves drawing a paper picture again that is on the canvas already. */
import type { Paper } from '@videocontrol/animation'

/** What is laid, in words. Equal words make equal pictures. */
const inWords = (name: string, values: unknown[]): string =>
  JSON.stringify([name, values])

/** Paper on which nothing can be seen. It only notes what is laid. */
export function noting(): { paper: Paper; notes: readonly string[] } {
  const notes: string[] = []
  const note =
    (name: string) =>
    (...values: unknown[]) =>
      void notes.push(inWords(name, values))
  return {
    notes,
    paper: {
      begin: note('begin'),
      glowingDisc: note('disc'),
      sheet: note('sheet'),
      letters: note('letters'),
      get canvas(): OffscreenCanvas {
        throw new Error('This paper has no picture')
      },
    },
  }
}

/**
 * In stop motion, several pictures in a row are made of the same sheets, and only
 * the film on them differs. So what is laid waits as long as it is the same as in
 * the picture before. At the first difference all of it is drawn. Every mistake
 * is still found where it was made: what waits was drawn before without one.
 */
export function sparing(paper: Paper): Paper {
  /** What made the picture on the canvas, and what makes the present one. */
  let before: string[] = []
  let now: string[] = []
  /** What was not drawn so far, or undefined once the picture differs. */
  let waiting: (() => void)[] | undefined

  function drawWaiting(): void {
    const left = waiting ?? []
    waiting = undefined
    for (const draw of left) draw()
  }

  function lay<Values extends unknown[]>(
    name: string,
    draw: (...values: Values) => void,
    values: Values
  ): void {
    const said = inWords(name, values)
    if (waiting && before[now.length] === said) {
      // A copy, because the animation may change its own afterwards
      const kept = structuredClone(values)
      waiting.push(() => draw(...kept))
    } else {
      drawWaiting()
      draw(...values)
    }
    now.push(said)
  }

  return {
    begin(...values) {
      // If all is still waiting, the canvas holds the picture before that one
      if (!waiting) before = now
      now = []
      waiting = []
      lay('begin', paper.begin, values)
    },
    glowingDisc: (...values) => lay('disc', paper.glowingDisc, values),
    sheet: (...values) => lay('sheet', paper.sheet, values),
    letters: (...values) => lay('letters', paper.letters, values),
    get canvas() {
      if (now.length !== before.length) drawWaiting()
      return paper.canvas
    },
  }
}
