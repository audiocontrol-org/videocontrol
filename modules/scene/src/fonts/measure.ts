import { get2dContext } from '@videocontrol/video-core'
import { canvasFont } from './canvasFont'
import { checkLetters } from './checkLetters'

/**
 * Returns the width of a text for createTrack, in the font in which paper cuts
 * the letters. The font must be loaded and have all letters.
 */
export function createMeasure(
  family: string,
  size: number
): (text: string) => number {
  checkLetters(family, '')
  const pen = get2dContext(new OffscreenCanvas(1, 1), 'measuring letters')
  pen.font = canvasFont(size, family)
  return (text) => {
    checkLetters(family, text)
    return pen.measureText(text).width
  }
}
