import { cssColor } from './colors'
import type { RGB } from './colors'
import type { BeamStyle, Point } from './trace'

/** Makes the middle of the beam lighter than its color. */
function brighten({ r, g, b }: RGB): RGB {
  const lighter = (value: number) => Math.min(255, value + 100)
  return { r: lighter(r), g: lighter(g), b: lighter(b) }
}

/** Draws a line through the points as a beam with a bright middle. */
export function strokeBeam(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  style: BeamStyle,
  color: RGB,
  alpha: number,
  width: number
): void {
  ctx.beginPath()
  points.forEach(({ x, y }, index) => {
    if (index === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })

  ctx.lineJoin = style.lineJoin
  ctx.lineCap = style.lineCap
  ctx.strokeStyle = cssColor(color, alpha)
  ctx.lineWidth = width
  ctx.stroke()

  ctx.strokeStyle = cssColor(brighten(color), alpha * style.hotspotAlpha)
  ctx.lineWidth = width * style.hotspotWidth
  ctx.stroke()
}
