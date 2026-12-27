import type { AudioAnalysisData } from '@videocontrol/video-core'
import type { ScopeParams } from '@/stores/scopeStore'

export interface Point {
  x: number
  y: number
}

/** How the line of a trace looks, apart from its color and width. */
export interface BeamStyle {
  lineJoin: CanvasLineJoin
  lineCap: CanvasLineCap
  /** The bright line in the middle of the beam, relative to the beam. */
  hotspotWidth: number
  hotspotAlpha: number
}

/** The glass that the traces are drawn on, in pixels. */
export interface Screen {
  width: number
  height: number
  /** The middle of the grid, which is not quite that of the glass. */
  center: Point
  /** The height of the spectrum's zero line, the last line of the grid. */
  baseline: number
}

/** One display mode: where its line runs on the screen, and its look. */
export interface Trace {
  style: BeamStyle
  getPoints: (
    data: AudioAnalysisData,
    screen: Screen,
    params: Pick<ScopeParams, 'gain' | 'density'>
  ) => Point[]
}

/** How far a full-scale sample reaches from the center, by the height. */
const TRACE_REACH = 0.4

/**
 * Converts a time domain byte, which has silence at 128, to the distance in
 * pixels from the center of the screen. It is the same in both directions.
 */
export function deflect(byte: number, gain: number, screen: Screen): number {
  return ((byte - 128) / 128) * gain * (screen.height * TRACE_REACH)
}

/** How many samples to move on for each point. */
export function sampleStep(density: number): number {
  return Math.max(1, Math.floor(1 / density))
}
