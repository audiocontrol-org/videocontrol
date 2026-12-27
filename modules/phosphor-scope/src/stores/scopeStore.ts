import type { VisualizationMode, PhosphorColor } from '@videocontrol/video-core'
import { createParamStore } from './paramStore'

export interface ScopeParams {
  mode: VisualizationMode
  color: PhosphorColor
  persistence: number
  glowIntensity: number
  beamWidth: number
  bloomRadius: number
  gain: number
  density: number
  scanlineAlpha: number
  noiseAmount: number
  flickerAmount: number
}

export const useScopeStore = createParamStore<ScopeParams>({
  // Default values from original
  mode: 'waveform',
  color: 'green',
  persistence: 0.85,
  glowIntensity: 1.5,
  beamWidth: 2.0,
  bloomRadius: 12,
  gain: 1.0,
  density: 1.0,
  scanlineAlpha: 0.08,
  noiseAmount: 0.02,
  flickerAmount: 0.02,
})
