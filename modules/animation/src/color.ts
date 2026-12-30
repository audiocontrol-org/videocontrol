import { fraction } from './check'

/** Red, green and blue, each from 0 to 1. */
export type Rgb = readonly [number, number, number]

/** Reads a color written as #RRGGBB. */
export function parseColor(color: string): Rgb {
  const parts = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color)
  if (!parts) throw new Error(`A color must be written #RRGGBB, not "${color}"`)
  const [, red, green, blue] = parts
  const level = (hex: string) => parseInt(hex, 16) / 255
  return [level(red), level(green), level(blue)]
}

/** A color on the way from one to another: share 0 is the first, 1 the second. */
export function mixColors(from: string, to: string, share: number): string {
  fraction(share, 'share of a color')
  const end = parseColor(to)
  const parts = parseColor(from).map((part, i) =>
    Math.round(255 * (part + (end[i] - part) * share))
      .toString(16)
      .padStart(2, '0')
  )
  return `#${parts.join('')}`
}
