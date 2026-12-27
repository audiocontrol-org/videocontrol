import type { PhosphorColor } from '@videocontrol/video-core'

export interface RGB {
  r: number
  g: number
  b: number
}

/**
 * The only definition of the phosphor colors. The trace, the color buttons and
 * the Tailwind theme all use it.
 */
export const PHOSPHOR_COLORS: Record<PhosphorColor, RGB> = {
  green: { r: 57, g: 255, b: 20 },
  amber: { r: 255, g: 191, b: 0 },
  blue: { r: 0, g: 212, b: 255 },
  white: { r: 220, g: 220, b: 220 },
}

export function cssColor({ r, g, b }: RGB, alpha = 1): string {
  return alpha === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`
}
