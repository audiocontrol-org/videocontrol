/**
 * What a printed page is made of. Positions and lengths are in a space 1280
 * wide, whatever the output size.
 */
import type { Shape } from '../paper/types'

/** One piece of an area: the part of it that is nearest to x and y. */
export interface Pane {
  x: number
  y: number
  /** The color of the glass, written #RRGGBB. */
  color: string
  /** How dark it is in print, from 0 for bare paper to 1 for black. */
  tone: number
  /** 0 is print, 1 is glass. */
  glass: number
  /** How much light comes through the glass, 1 for normal. */
  light: number
}

/** A part of a picture, which its panes share out between them. It has at least one. */
export interface Area {
  shapes: readonly Shape[]
  panes: readonly Pane[]
  /** Thinner lead, for small things such as fingers. */
  fine?: boolean
  /** In print, a line of ink goes round it. */
  outlined?: boolean
}

/** The daylight behind the glass: strongest at a place, with clouds before it. */
export interface Daylight {
  x: number
  y: number
  reach: number
  /** How bright it is far away from that place. */
  base: number
  /** How far the clouds have gone. */
  clouds: number
}

/** A rectangle on the page that a picture stays inside. */
export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface PictureLook {
  daylight: Daylight
  /** Without it, the picture may cover the whole page. */
  box?: Box
  /** How much of the ink is on the paper, from 0 to 1. */
  ink: number
  /** How much colored light falls from the glass onto the page. */
  spill: number
  /** How far the glass lies above the page, which sets its shadow. */
  lift: number
}

export interface SheetOfNews {
  color: string
  /** 1 for a page in full light, 0 for one in the dark. */
  light: number
  /** Each new value moves the surface of the paper a little. */
  touch: number
}
