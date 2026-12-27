import { createEventEmitter } from '@videocontrol/video-core'
import type {
  AudioEngineEventMap,
  AudioEngineState,
  RecordingFileType,
  VideoRecorderEventMap,
} from '@videocontrol/video-core'
import { vi } from 'vitest'
import { createRecordingController } from './recordingController'
import type {
  PlayableCheck,
  RecordingDeps,
  RecordingPhase,
} from './recordingController'

function engineState(isPlaying: boolean): AudioEngineState {
  return {
    isPlaying,
    isLoaded: true,
    duration: 10,
    currentTime: 0,
    fileName: 'tone.wav',
  }
}

export function createDestination(): MediaStreamAudioDestinationNode {
  return Object.create(null, { stream: { value: Object.create(null) } })
}

export function setup(fileType: RecordingFileType = 'mp4') {
  const engineEvents = createEventEmitter<AudioEngineEventMap>()
  const recorderEvents = createEventEmitter<VideoRecorderEventMap>()
  let engineListenerCount = 0
  const on: typeof engineEvents.on = (event, listener) => {
    engineListenerCount++
    return engineEvents.on(event, listener)
  }
  const off: typeof engineEvents.off = (event, listener) => {
    engineListenerCount--
    engineEvents.off(event, listener)
  }
  const emitPlaying = (isPlaying: boolean) =>
    engineEvents.emit('statechange', engineState(isPlaying))

  // Like the engine, stopping playback emits a stopped state synchronously
  const stopPlayback = vi.fn(() => emitPlaying(false))
  const engine = {
    resume: vi.fn(() => Promise.resolve()),
    createMediaStreamDestination: vi.fn(
      (): MediaStreamAudioDestinationNode | null => createDestination()
    ),
    playForRecording: vi.fn((_destination: MediaStreamAudioDestinationNode) => {
      emitPlaying(false)
      emitPlaying(true)
      return stopPlayback
    }),
    on,
    off,
  }
  const recorder = {
    setFormat: vi.fn(),
    start: vi.fn((_stream?: MediaStream, drawFirstFrame?: () => void) => {
      drawFirstFrame?.()
      recorderEvents.emit('start', { format: 'square', fileType })
    }),
    stop: vi.fn(),
    cancel: vi.fn(),
    on: recorderEvents.on,
  }

  const frames = new Map<number, (timestamp: number) => void>()
  let nextFrameId = 1
  const phases: RecordingPhase[] = ['idle']
  const errors: string[] = []
  const notices: string[] = []
  const drawFrame = vi.fn((_timestamp: number) => {})
  const deps = {
    engine,
    recorder,
    createFrameDrawer: vi.fn(() => drawFrame),
    getFormat: vi.fn(() => 'square' as const),
    now: vi.fn(() => 5),
    requestFrame: vi.fn((callback: (timestamp: number) => void) => {
      const id = nextFrameId++
      frames.set(id, callback)
      return id
    }),
    cancelFrame: vi.fn((id: number) => {
      frames.delete(id)
    }),
    checkPlayable: vi.fn(
      (_blob: Blob): Promise<PlayableCheck> => Promise.resolve('playable')
    ),
    save: vi.fn((_blob: Blob, _filename: string) => {}),
    onPhase: (phase: RecordingPhase) => {
      phases.push(phase)
    },
    onElapsed: vi.fn((_seconds: number) => {}),
    onError: (message: string) => {
      errors.push(message)
    },
    onNotice: (message: string) => {
      notices.push(message)
    },
  } satisfies RecordingDeps

  const blob = new Blob(['video'])
  return {
    controller: createRecordingController(deps),
    deps,
    engine,
    recorder,
    stopPlayback,
    drawFrame,
    phases,
    errors,
    notices,
    frames,
    blob,
    emitPlaying,
    emitRecorderError: (message: string) =>
      recorderEvents.emit('error', new Error(message)),
    emitElapsed: (elapsedTime: number) =>
      recorderEvents.emit('timeupdate', { elapsedTime }),
    complete: () =>
      recorderEvents.emit('complete', {
        blob,
        filename: `recording.${fileType}`,
        fileType,
      }),
    runFrame: (timestamp: number) => {
      const callbacks = [...frames.values()]
      frames.clear()
      callbacks.forEach((callback) => callback(timestamp))
    },
    stateListenerCount: () => engineListenerCount,
  }
}
