/** What the press accepts, checked before anything is drawn. */
import { aboveZero, atLeastZero, finite, fraction } from '../check'
import { checkShape } from '../paper/checks'
import type { Area, Box, PictureLook } from './types'

/**
 * The number of a pane goes through a texture of half floats, which hold whole
 * numbers exactly only up to this one.
 */
export const MOST_PANES = 2048

export function checkAreas(areas: readonly Area[]): void {
  let count = 0
  for (const { shapes, panes } of areas) {
    shapes.forEach(checkShape)
    if (panes.length === 0) throw new Error('An area needs at least one pane')
    count += panes.length
    for (const { x, y, tone, glass, light } of panes) {
      finite(x, 'pane x')
      finite(y, 'pane y')
      fraction(tone, 'tone of a pane')
      fraction(glass, 'glass of a pane')
      atLeastZero(light, 'light of a pane')
    }
  }
  if (count > MOST_PANES) {
    throw new Error(
      `The areas have ${count} panes together. One picture() can show ${MOST_PANES}, so share them out between several`
    )
  }
}

/** Two places on the page, of which the first must come first. */
export function checkSpan(from: number, to: number, name: string): void {
  finite(from, name)
  finite(to, name)
  if (from >= to) {
    throw new Error(`The ${name} must go up, not from ${from} to ${to}`)
  }
}

function checkBox({ left, top, right, bottom }: Box): void {
  checkSpan(left, right, 'left and right of the box')
  checkSpan(top, bottom, 'top and bottom of the box')
}

export function checkPictureLook(look: PictureLook): void {
  const { daylight, box, ink, spill, lift } = look
  finite(daylight.x, 'daylight x')
  finite(daylight.y, 'daylight y')
  aboveZero(daylight.reach, 'daylight reach')
  atLeastZero(daylight.base, 'daylight base')
  finite(daylight.clouds, 'daylight clouds')
  if (box) checkBox(box)
  fraction(ink, 'amount of ink')
  atLeastZero(spill, 'spill')
  atLeastZero(lift, 'lift')
}
