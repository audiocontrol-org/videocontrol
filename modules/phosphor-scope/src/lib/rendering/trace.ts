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

/** One display mode: where its line runs on a square screen, and its look. */
export interface Trace {
  style: BeamStyle
  getPoints: (
    data: AudioAnalysisData,
    size: number,
    params: Pick<ScopeParams, 'gain' | 'density'>
  ) => Point[]
}

/** Converts a time domain byte, which has silence at 128, to -1..1 and gain. */
export function toSample(byte: number, gain: number): number {
  return ((byte - 128) / 128) * gain
}

/** How many samples to move on for each point. */
export function sampleStep(density: number): number {
  return Math.max(1, Math.floor(1 / density))
}
