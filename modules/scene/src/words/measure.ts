import { get2dContext } from '@videocontrol/video-core'
import { canvasFont } from '../paper/paint'

/**
 * Returns the width of a text for createTrack, in the font in which paper cuts
 * the letters. The font must be loaded.
 */
export function createMeasure(
  family: string,
  size: number
): (text: string) => number {
  const pen = get2dContext(new OffscreenCanvas(1, 1), 'measuring letters')
  pen.font = canvasFont(family, size)
  return (text) => pen.measureText(text).width
}
