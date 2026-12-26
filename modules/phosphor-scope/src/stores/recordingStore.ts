import { create } from 'zustand'
import type { VideoFormat } from '@videocontrol/video-core'
import type { RecordingPhase } from '@/lib/recording'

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
  // Counted, because a newer message can have the same text
  let errorVersion = 0
  let noticeVersion = 0

  return {
    phase: 'idle',
    error: null,
    notice: null,
    format: 'youtube',
    elapsedTime: 0,

    setFormat: (format) => set({ format }),
    // A recording that starts replaces the messages from an earlier one
    setPhase: (phase) =>
      set(
        phase === 'recording' ? { phase, error: null, notice: null } : { phase }
      ),
    setError: (error) => {
      errorVersion++
      set({ error })
    },
    setNotice: (notice) => {
      noticeVersion++
      set({ notice })
    },
    captureMessages: () => {
      const error = errorVersion
      const notice = noticeVersion
      return () => {
        if (error === errorVersion) set({ error: null })
        if (notice === noticeVersion) set({ notice: null })
      }
    },
    setElapsedTime: (elapsedTime) => set({ elapsedTime }),
  }
})
