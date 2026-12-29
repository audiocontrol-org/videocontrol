/** The two half circles that make a limb. Straight sides join them. */
import type { Limb, Point } from './types'

export interface HalfCircle {
  x: number
  y: number
  radius: number
  /** The angle where it starts. It ends half a turn later. */
  from: number
}

export function limbEnds([ax, ay, bx, by, startWidth, endWidth]: Limb): [
  HalfCircle,
  HalfCircle,
] {
  const side = Math.atan2(by - ay, bx - ax) + Math.PI / 2
  return [
    { x: ax, y: ay, radius: startWidth / 2, from: side },
    { x: bx, y: by, radius: endWidth / 2, from: side + Math.PI },
  ]
}

export const onCircle = (
  { x, y, radius }: HalfCircle,
  angle: number
): Point => [x + radius * Math.cos(angle), y + radius * Math.sin(angle)]
