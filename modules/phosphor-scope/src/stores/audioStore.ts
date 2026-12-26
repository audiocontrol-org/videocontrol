import { create } from 'zustand'
import { AudioEngine } from '@videocontrol/video-core'
import type { AudioEngineState } from '@videocontrol/video-core'
import { useRecordingStore } from './recordingStore'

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
  const engine = new AudioEngine()

  // Counted, because a newer error can have the same text
  let errorVersion = 0
  const showError = (error: string) => {
    errorVersion++
    set({ error })
  }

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
    showError(`Could not play the audio. Try again. (${error.message})`)
  })

  engine.on('ended', () => {
    set({ isPlaying: false })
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
      const versionAtStart = errorVersion
      const clearRecordingMessages = useRecordingStore
        .getState()
        .captureMessages()

      try {
        await get().engine.loadFile(file)
      } catch {
        // Replaces the message from the engine's own 'error' event
        showError(`Could not read ${file.name} as audio`)
        return
      }
      if (versionAtStart === errorVersion) set({ error: null })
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
