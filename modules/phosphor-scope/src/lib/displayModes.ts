import type { VisualizationMode } from '@videocontrol/video-core'

export interface DisplayMode {
  mode: VisualizationMode
  label: string
  /** The key that chooses the mode. */
  key: string
}

/** The display modes in the order in which the controls show them. */
export const DISPLAY_MODES: DisplayMode[] = [
  { mode: 'waveform', label: 'Wave', key: '1' },
  { mode: 'lissajous', label: 'Lissajous', key: '2' },
  { mode: 'spectrum', label: 'FFT', key: '3' },
]
