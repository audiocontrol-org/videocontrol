import { DEFAULT_VIDEO_FORMAT } from '@videocontrol/video-core'
import { create } from 'zustand'
import type { VideoFormat } from '@videocontrol/video-core'
import type { RecordingPhase } from '@/lib/recording'
import { createMessageSlot } from './messageSlot'

interface RecordingState {
  phase: RecordingPhase
  error: string | null
  /** Something to say about a recording that was saved. */
  notice: string | null
  format: VideoFormat
  elapsedTime: number
}

interface RecordingActions {
  setFormat: (format: VideoFormat) => void
  setPhase: (phase: RecordingPhase) => void
  setError: (error: string | null) => void
  setNotice: (notice: string | null) => void
  /** Returns a function that clears the messages set so far, but no newer ones. */
  captureMessages: () => () => void
  setElapsedTime: (time: number) => void
}

type RecordingStore = RecordingState & RecordingActions

export const useRecordingStore = create<RecordingStore>((set) => {
  const errorSlot = createMessageSlot((error) => set({ error }))
  const noticeSlot = createMessageSlot((notice) => set({ notice }))

  return {
    phase: 'idle',
    error: null,
    notice: null,
    format: DEFAULT_VIDEO_FORMAT,
    elapsedTime: 0,

    setFormat: (format) => set({ format }),
    // A recording that starts replaces the messages from an earlier one
    setPhase: (phase) =>
      set(
        phase === 'recording' ? { phase, error: null, notice: null } : { phase }
      ),
    setError: errorSlot.show,
    setNotice: noticeSlot.show,
    captureMessages: () => {
      const clearError = errorSlot.capture()
      const clearNotice = noticeSlot.capture()
      return () => {
        clearError()
        clearNotice()
      }
    },
    setElapsedTime: (elapsedTime) => set({ elapsedTime }),
  }
})
