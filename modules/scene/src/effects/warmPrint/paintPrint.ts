/**
 * The dirt of a picture, painted for the shader: dark dirt in red and light
 * dirt in green.
 */
import type { Point, Print } from './print'

const ink = (dark: boolean, value: number): string =>
  dark ? `rgb(${value},0,0)` : `rgb(0,${value},0)`

function trace(
  pen: OffscreenCanvasRenderingContext2D,
  points: readonly Point[]
): void {
  pen.beginPath()
  for (const [x, y] of points) pen.lineTo(x, y)
}

export function paintPrint(
  pen: OffscreenCanvasRenderingContext2D,
  { specks, hairs, lines }: Print
): void {
  pen.globalCompositeOperation = 'lighter'
  for (const { dark, value, points } of specks) {
    pen.fillStyle = ink(dark, value)
    trace(pen, points)
    pen.fill()
  }
  for (const points of hairs) {
    pen.strokeStyle = ink(true, 170)
    pen.lineWidth = 1.2
    trace(pen, points)
    pen.stroke()
  }
  for (const { value, from, to } of lines) {
    pen.strokeStyle = ink(false, value)
    pen.lineWidth = 0.9
    trace(pen, [from, to])
    pen.stroke()
  }
}
