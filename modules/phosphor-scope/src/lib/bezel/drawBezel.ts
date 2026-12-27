import { BEZEL, type BezelLayout } from './geometry'

const FULL_TURN = Math.PI * 2
const SCREW_INSET = 36
const KNOB_COLUMNS = [160, 320, 480, 640]
const KNOB_ROW = 810
const KNOB_RADIUS = 46

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, FULL_TURN)
}

function verticalGradient(
  ctx: CanvasRenderingContext2D,
  top: number,
  bottom: number,
  from: string,
  to: string
): CanvasGradient {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom)
  gradient.addColorStop(0, from)
  gradient.addColorStop(1, to)
  return gradient
}

/** Adds a rounded rectangle inside the bezel's edges to the path. */
function outline(ctx: CanvasRenderingContext2D, inset: number, radius: number) {
  const { width, height } = BEZEL
  ctx.roundRect(inset, inset, width - 2 * inset, height - 2 * inset, radius)
}

/** Panel with a hole where the CRT shows through. */
function drawPanel(ctx: CanvasRenderingContext2D) {
  const { cx, cy, r } = BEZEL.crt
  const edge = () => outline(ctx, 4, 28)

  ctx.beginPath()
  edge()
  ctx.moveTo(cx + r, cy)
  ctx.arc(cx, cy, r, 0, FULL_TURN)
  ctx.fillStyle = verticalGradient(ctx, 0, BEZEL.height, '#202020', '#111111')
  ctx.fill('evenodd')

  ctx.lineWidth = 3
  ctx.strokeStyle = '#333333'
  ctx.beginPath()
  edge()
  ctx.stroke()

  ctx.lineWidth = 2
  ctx.strokeStyle = '#2a2a2a'
  ctx.beginPath()
  outline(ctx, 18, 18)
  ctx.stroke()
}

/** Ring whose inner edge meets the CRT circle. */
function drawRing(ctx: CanvasRenderingContext2D) {
  const { cx, cy, r } = BEZEL.crt
  const ringWidth = 22

  disc(ctx, cx, cy, r + ringWidth / 2)
  ctx.lineWidth = ringWidth
  ctx.strokeStyle = verticalGradient(ctx, cy - r, cy + r, '#4a4a4a', '#1f1f1f')
  ctx.stroke()

  ctx.lineWidth = 2
  ctx.strokeStyle = '#555555'
  disc(ctx, cx, cy, r + ringWidth)
  ctx.stroke()

  ctx.lineWidth = 4
  ctx.strokeStyle = '#000000'
  disc(ctx, cx, cy, r + 2)
  ctx.stroke()
}

function drawScrew(ctx: CanvasRenderingContext2D, x: number, y: number) {
  disc(ctx, x, y, 10)
  ctx.fillStyle = verticalGradient(ctx, y - 10, y + 10, '#5a5a5a', '#262626')
  ctx.fill()

  ctx.lineWidth = 3
  ctx.strokeStyle = '#0a0a0a'
  ctx.beginPath()
  ctx.moveTo(x - 6, y + 6)
  ctx.lineTo(x + 6, y - 6)
  ctx.stroke()
}

function drawKnob(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const r = KNOB_RADIUS

  disc(ctx, x, y, r + 8)
  ctx.fillStyle = '#0a0a0a'
  ctx.fill()

  disc(ctx, x, y, r)
  ctx.fillStyle = verticalGradient(ctx, y - r, y + r, '#484848', '#1a1a1a')
  ctx.fill()

  disc(ctx, x, y, r - 9)
  ctx.fillStyle = verticalGradient(ctx, y - r, y + r, '#2e2e2e', '#222222')
  ctx.fill()

  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#9a9a9a'
  ctx.beginPath()
  ctx.moveTo(x, y - r + 14)
  ctx.lineTo(x, y - r + 28)
  ctx.stroke()
}

/** Draws the bezel over the scope; the CRT circle is left transparent. */
export function drawBezel(
  ctx: CanvasRenderingContext2D,
  layout: BezelLayout
): void {
  const scale = layout.width / BEZEL.width
  const right = BEZEL.width - SCREW_INSET
  const bottom = BEZEL.height - SCREW_INSET

  ctx.save()
  ctx.translate(layout.x, layout.y)
  ctx.scale(scale, scale)

  drawPanel(ctx)
  drawRing(ctx)
  for (const x of [SCREW_INSET, right]) {
    for (const y of [SCREW_INSET, bottom]) {
      drawScrew(ctx, x, y)
    }
  }
  for (const x of KNOB_COLUMNS) {
    drawKnob(ctx, x, KNOB_ROW)
  }

  ctx.restore()
}
