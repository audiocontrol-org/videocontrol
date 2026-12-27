/** The 2D drawings that shape the sheets. */
import type { Letter, LetterLook, Shape } from './types'

export function paintShape(
  pen: OffscreenCanvasRenderingContext2D,
  shape: Shape
): void {
  pen.beginPath()
  if ('poly' in shape) {
    shape.poly.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)))
  } else {
    // A circle at each end, joined by straight sides
    for (const [ax, ay, bx, by, startWidth, endWidth] of shape.limbs) {
      const side = Math.atan2(by - ay, bx - ax) + Math.PI / 2
      const start = startWidth / 2
      const end = endWidth / 2
      pen.moveTo(ax + start * Math.cos(side), ay + start * Math.sin(side))
      pen.arc(ax, ay, start, side, side + Math.PI)
      pen.lineTo(bx - end * Math.cos(side), by - end * Math.sin(side))
      pen.arc(bx, by, end, side + Math.PI, side + 2 * Math.PI)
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

/** The canvas font of a family at a size, for drawing and for measuring. */
export const canvasFont = (family: string, size: number): string =>
  `${size}px "${family}"`

/** Each letter in a gray that says how much light is behind it. */
export function paintLetters(
  pen: OffscreenCanvasRenderingContext2D,
  { font, size }: Pick<LetterLook, 'font' | 'size'>,
  letters: readonly Letter[]
): void {
  pen.font = canvasFont(font, size)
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
