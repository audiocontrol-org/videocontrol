import { resizeLayer } from '@videocontrol/animation'
import { get2dContext } from '@videocontrol/video-core'

/**
 * Returns a function that reads the pixels of a finished picture. It reads a
 * copy, because Chrome may move a canvas that is often read from the graphics
 * chip to the processor, and that would change pixels partway through a video.
 */
export function createReader(
  width: number,
  height: number
): (picture: HTMLCanvasElement) => ImageData {
  const canvas = document.createElement('canvas')
  resizeLayer({ canvas }, width, height)
  const copy = get2dContext(canvas, 'reading pictures', {
    willReadFrequently: true,
  })
  return (picture) => {
    copy.clearRect(0, 0, width, height)
    copy.drawImage(picture, 0, 0)
    return copy.getImageData(0, 0, width, height)
  }
}
