/** What paper accepts, checked before anything is drawn. */
import { aboveZero, atLeastZero, finite, fraction } from '../check'
import { parseColor, type Rgb } from '../color'
import type { Lamp, Letter, LetterLook, Shape, SheetLook } from './types'

function checkRgb(color: Rgb, name: string): void {
  for (const part of color) fraction(part, name)
}

/** A checked copy, so that a later change to the caller's lamp has no effect. */
export function checkedLamp(lamp: Lamp): Lamp {
  finite(lamp.x, 'lamp x')
  finite(lamp.y, 'lamp y')
  aboveZero(lamp.reach, 'lamp reach')
  atLeastZero(lamp.power, 'lamp power')
  checkRgb(lamp.tint, 'lamp tint')
  const [red, green, blue] = lamp.tint
  return { ...lamp, tint: [red, green, blue] }
}

/** How one sheet is to be drawn, with its color read. */
export interface CheckedLook {
  colour: Rgb
  lift: number
  glow: number
}

export function checkedLook({ color, lift, glow }: SheetLook): CheckedLook {
  atLeastZero(lift, 'lift')
  atLeastZero(glow, 'glow')
  return { colour: parseColor(color), lift, glow }
}

export function checkShape(shape: Shape): void {
  if ('poly' in shape) {
    for (const [x, y] of shape.poly) {
      finite(x, 'polygon point')
      finite(y, 'polygon point')
    }
    return
  }
  for (const [ax, ay, bx, by, startWidth, endWidth] of shape.limbs) {
    finite(ax, 'limb end')
    finite(ay, 'limb end')
    finite(bx, 'limb end')
    finite(by, 'limb end')
    atLeastZero(startWidth, 'limb width')
    atLeastZero(endWidth, 'limb width')
  }
}

/** The letters and their look, apart from the color of their sheet. */
export function checkLettering(
  { font, size, light }: LetterLook,
  letters: readonly Letter[]
): void {
  // The canvas would keep its default font and size, without any error
  if (font.trim() === '') {
    throw new Error(`The font must be the name of a family, not "${font}"`)
  }
  aboveZero(size, 'letter size')
  checkRgb(light, 'light color')
  for (const letter of letters) {
    finite(letter.x, 'letter x')
    finite(letter.y, 'letter y')
    finite(letter.degrees, 'letter degrees')
    fraction(letter.light, 'letter light')
  }
}
