/** Bezel dimensions in its own drawing units. */
export const BEZEL = {
  width: 800,
  height: 960,
  crt: { cx: 400, cy: 360, r: 280 },
} as const

export interface BezelLayout {
  x: number
  y: number
  width: number
  height: number
  /** Square that bounds the transparent CRT circle. */
  crt: { x: number; y: number; size: number }
}

/** Centers the bezel in an area, scaled to `fill` of the largest size that fits. */
export function layoutBezel(
  areaWidth: number,
  areaHeight: number,
  fill: number
): BezelLayout {
  const scale =
    Math.min(areaWidth / BEZEL.width, areaHeight / BEZEL.height) * fill
  const width = BEZEL.width * scale
  const height = BEZEL.height * scale
  const x = (areaWidth - width) / 2
  const y = (areaHeight - height) / 2
  const { cx, cy, r } = BEZEL.crt

  return {
    x,
    y,
    width,
    height,
    crt: {
      x: x + (cx - r) * scale,
      y: y + (cy - r) * scale,
      size: r * 2 * scale,
    },
  }
}
