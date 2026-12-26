import { create } from 'zustand'
import type { VideoFormat } from '@videocontrol/video-core'
import type { RecordingPhase } from '@/lib/recording'

interface RecordingState {
  phase: RecordingPhase
  error: string | null
  format: VideoFormat
  elapsedTime: number
}

interface RecordingActions {
  setFormat: (format: VideoFormat) => void
  setPhase: (phase: RecordingPhase) => void
  setError: (error: string | null) => void
  setElapsedTime: (time: number) => void
}

type RecordingStore = RecordingState & RecordingActions

export const useRecordingStore = create<RecordingStore>((set) => ({
  phase: 'idle',
  error: null,
  format: 'youtube',
  elapsedTime: 0,

  setFormat: (format) => set({ format }),
  // A recording that starts replaces the error from an earlier one
  setPhase: (phase) =>
    set(phase === 'recording' ? { phase, error: null } : { phase }),
  setError: (error) => set({ error }),
  setElapsedTime: (elapsedTime) => set({ elapsedTime }),
}))
