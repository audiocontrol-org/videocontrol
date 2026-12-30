/** The 2D drawings that shape the sheets. */
import { canvasFont } from '../fonts/canvasFont'
import { limbEnds, onCircle } from './limb'
import type { Letter, LetterLook, Shape } from './types'

export function paintShape(
  pen: OffscreenCanvasRenderingContext2D,
  shape: Shape
): void {
  pen.beginPath()
  if ('poly' in shape) {
    shape.poly.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)))
  } else {
    for (const limb of shape.limbs) {
      const ends = limbEnds(limb)
      pen.moveTo(...onCircle(ends[0], ends[0].from))
      // Each arc starts with a straight line from where the pen is
      for (const { x, y, radius, from } of ends) {
        pen.arc(x, y, radius, from, from + Math.PI)
      }
      pen.closePath()
    }
  }
  pen.fill()
}

export function paintDisc(
  pen: OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number
): void {
  pen.beginPath()
  pen.arc(x, y, radius, 0, 7)
  pen.fill()
}

/** Each letter in a gray that says how much light is behind it. */
export function paintLetters(
  pen: OffscreenCanvasRenderingContext2D,
  { font, size }: Pick<LetterLook, 'font' | 'size'>,
  letters: readonly Letter[]
): void {
  pen.font = canvasFont(size, font)
  pen.textAlign = 'center'
  for (const { text, x, y, degrees, light } of letters) {
    pen.save()
    pen.translate(x, y)
    pen.rotate((degrees * Math.PI) / 180)
    const gray = Math.round(255 * light)
    pen.fillStyle = `rgb(${gray},${gray},${gray})`
    pen.fillText(text, 0, 0)
    pen.restore()
  }
}
