/** What paper accepts, checked before anything is drawn. */
import { aboveZero, atLeastZero } from '../check'
import { parseColor, type Rgb } from '../color'
import type { Lamp, Shape, SheetLook } from './types'

export function checkedLamp(lamp: Lamp): Lamp {
  aboveZero(lamp.reach, 'lamp reach')
  atLeastZero(lamp.power, 'lamp power')
  return lamp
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
  if ('limbs' in shape) {
    for (const [, , , , startWidth, endWidth] of shape.limbs) {
      atLeastZero(startWidth, 'limb width')
      atLeastZero(endWidth, 'limb width')
    }
  }
}
