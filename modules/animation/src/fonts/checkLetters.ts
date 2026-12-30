/**
 * The canvas takes letters that a font lacks from a font of the computer,
 * without any error. Then the picture would depend on the computer.
 */
import { get2dContext } from '@videocontrol/video-core'
import { characters } from '../words/characters'
import { canvasFont } from './canvasFont'
import { probeFont } from './probeFont'

/** Measures a letter in some families, with a probe behind them. */
type Measure = (letter: string, ...families: string[]) => number

/** One measure for each of two probes, in which every letter differs in width. */
let probes: readonly [Measure, Measure] | undefined

function createProbe(advance: number): Measure {
  const name = `videocontrol probe ${advance}`
  const face = new FontFace(name, probeFont(advance))
  if (face.status !== 'loaded') {
    throw new Error('This browser cannot check which letters a font has')
  }
  document.fonts.add(face)
  const pen = get2dContext(new OffscreenCanvas(1, 1), 'checking letters')
  return (letter, ...families) => {
    pen.font = canvasFont(100, ...families, name)
    return pen.measureText(letter).width
  }
}

/** Whether a probe was used, which is so exactly if the width depends on it. */
function reachesProbe(letter: string, ...families: string[]): boolean {
  probes ??= [createProbe(1), createProbe(3)]
  const [one, other] = probes
  return one(letter, ...families) !== other(letter, ...families)
}

/** Characters that only join or separate others, and are never drawn. */
const INVISIBLE = /^\p{Default_Ignorable_Code_Point}+$/u

function checkLetter(family: string, letter: string): void {
  if (INVISIBLE.test(letter)) return
  // For some emoji the browser picks a font by itself, whatever is listed
  if (!reachesProbe(letter)) {
    throw new Error(
      `The browser draws "${letter}" in a font of its own choice, not in the font "${family}"`
    )
  }
  if (reachesProbe(letter, family)) {
    throw new Error(`The font "${family}" has no letter "${letter}"`)
  }
}

/** The loaded font of a name. The browser may give the name in quote marks. */
function loadedFace(family: string): FontFace {
  for (const face of document.fonts) {
    const name = face.family.replace(/^"(.*)"$/, '$1')
    if (name === family && face.status === 'loaded') return face
  }
  throw new Error(
    `The font "${family}" is not loaded. It must be in the files of the animation`
  )
}

/** What each font is known to have, since this is asked in every picture. */
const known = new WeakMap<FontFace, Set<string>>()

/** Throws unless the font is loaded from a file that has all of these letters. */
export function checkLetters(family: string, text: string): void {
  const face = loadedFace(family)
  const found = known.get(face) ?? new Set()
  known.set(face, found)
  if (found.has(text)) return
  for (const letter of characters(text)) {
    if (found.has(letter)) continue
    checkLetter(family, letter)
    found.add(letter)
  }
}
