import { create } from 'zustand'
import { AudioEngine } from '@videocontrol/video-core'
import type { AudioEngineState } from '@videocontrol/video-core'
import { sharePerPicture } from '@/lib/filmTime'
import { createMessageSlot } from './messageSlot'
import { useRecordingStore } from './recordingStore'

/** The share of the last spectrum that is left after each tick. */
const SPECTRUM_SMOOTHING = 0.8

interface AudioState {
  engine: AudioEngine
  isLoaded: boolean
  isPlaying: boolean
  fileName: string | null
  duration: number
  currentTime: number
  error: string | null
}

interface AudioActions {
  loadFile: (file: File) => Promise<void>
  play: () => void
  pause: () => void
  stop: () => void
  togglePlayback: () => void
  setSmoothing: (value: number) => void
  setFFTSize: (size: number) => void
  dismissError: () => void
}

type AudioStore = AudioState & AudioActions

export const useAudioStore = create<AudioStore>((set, get) => {
  // The analyser smooths once for each picture that reads it
  const engine = new AudioEngine({
    smoothingTimeConstant: sharePerPicture(SPECTRUM_SMOOTHING),
  })

  const errorSlot = createMessageSlot((error) => set({ error }))

  // Subscribe to engine events
  engine.on('statechange', (state: AudioEngineState) => {
    set({
      isLoaded: state.isLoaded,
      isPlaying: state.isPlaying,
      fileName: state.fileName,
      duration: state.duration,
      currentTime: state.currentTime,
    })
    // Playback that starts replaces an earlier error
    if (state.isPlaying) set({ error: null })
  })

  engine.on('error', (error) => {
    errorSlot.show(`Could not play the audio. Try again. (${error.message})`)
  })

  return {
    engine,
    isLoaded: false,
    isPlaying: false,
    fileName: null,
    duration: 0,
    currentTime: 0,
    error: null,

    loadFile: async (file: File) => {
      // Errors that appear during a slow load are newer than it
      const clearError = errorSlot.capture()
      const clearRecordingMessages = useRecordingStore
        .getState()
        .captureMessages()

      try {
        await get().engine.loadFile(file)
      } catch {
        // Replaces the message from the engine's own 'error' event
        errorSlot.show(`Could not read ${file.name} as audio`)
        return
      }
      clearError()
      clearRecordingMessages()
    },

    play: () => {
      get().engine.play()
    },

    pause: () => {
      get().engine.pause()
    },

    stop: () => {
      get().engine.stop()
    },

    togglePlayback: () => {
      get().engine.togglePlayback()
    },

    setSmoothing: (value: number) => {
      get().engine.setSmoothingTimeConstant(value)
    },

    setFFTSize: (size: number) => {
      get().engine.setFFTSize(size)
    },

    dismissError: () => set({ error: null }),
  }
})
