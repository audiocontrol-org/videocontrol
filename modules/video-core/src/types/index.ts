// Shared type definitions

export type PhosphorColor = 'green' | 'amber' | 'blue' | 'white'

export type VisualizationMode = 'waveform' | 'lissajous' | 'spectrum'

export type VideoFormat = 'youtube' | 'shorts' | 'instagram' | 'square'

export interface VideoFormatConfig {
  name: string
  width: number
  height: number
}

export const VIDEO_FORMATS: Record<VideoFormat, VideoFormatConfig> = {
  youtube: { name: 'YouTube', width: 1920, height: 1080 },
  shorts: { name: 'Shorts', width: 1080, height: 1920 },
  instagram: { name: 'Instagram', width: 1080, height: 1350 },
  square: { name: 'Square', width: 1080, height: 1080 },
}

export const DEFAULT_VIDEO_FORMAT: VideoFormat = 'youtube'

/** Pictures per second, as on film. */
export const FILM_FRAME_RATE = 24

// Audio types

export interface AudioEngineConfig {
  fftSize?: number
  smoothingTimeConstant?: number
}

export interface AudioAnalysisData {
  /** Time domain data for mono/left channel (waveform) */
  timeDomainLeft: Uint8Array
  /** Time domain data for right channel (for Lissajous) */
  timeDomainRight: Uint8Array
  /** Frequency data (for spectrum) */
  frequencyData: Uint8Array
}

export interface AudioEngineState {
  isPlaying: boolean
  isLoaded: boolean
  duration: number
  currentTime: number
  fileName: string | null
}

export interface AudioEngineEventMap {
  statechange: AudioEngineState
  ended: void
  loaded: { fileName: string; duration: number }
  error: Error
}

export type AudioEngineEventType = keyof AudioEngineEventMap

// Recording types

export interface VideoRecorderConfig {
  /** Video bitrate in bits per second (default: 8000000 = 8 Mbps) */
  videoBitsPerSecond?: number
}

/** Also the extension of the file. */
export type RecordingFileType = 'mp4' | 'webm'

export interface VideoRecorderState {
  isRecording: boolean
  format: VideoFormat
  elapsedTime: number
}

export interface VideoRecorderEventMap {
  start: { format: VideoFormat; fileType: RecordingFileType }
  stop: void
  complete: { blob: Blob; filename: string; fileType: RecordingFileType }
  error: Error
  timeupdate: { elapsedTime: number }
}

export type VideoRecorderEventType = keyof VideoRecorderEventMap
