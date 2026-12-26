import { vi } from 'vitest'
import type {
  AudioEngineEventMap,
  AudioEngineState,
  VideoRecorderEventMap,
} from '@videocontrol/video-core'
import { createRecordingController } from './recordingController'
import type {
  PlayableCheck,
  RecordingDeps,
  RecordingPhase,
} from './recordingController'

type Listeners<Events> = {
  [K in keyof Events]: Set<(data: Events[K]) => void>
}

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

export function deferred<T = void>() {
  let resolve: (value: T) => void = () => {}
  let reject: (error: Error) => void = () => {}
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

/** Lets every pending promise callback run. */
export const settle = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0))

export function setup() {
  const engineListeners: Listeners<AudioEngineEventMap> = {
    statechange: new Set(),
    ended: new Set(),
    loaded: new Set(),
    error: new Set(),
  }
  const recorderListeners: Listeners<VideoRecorderEventMap> = {
    start: new Set(),
    stop: new Set(),
    complete: new Set(),
    error: new Set(),
    timeupdate: new Set(),
  }
  const emitPlaying = (isPlaying: boolean) =>
    engineListeners.statechange.forEach((listener) =>
      listener(engineState(isPlaying))
    )
  const emitRecorderError = (message: string) =>
    recorderListeners.error.forEach((listener) => listener(new Error(message)))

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
    on<T extends keyof AudioEngineEventMap>(
      event: T,
      listener: (data: AudioEngineEventMap[T]) => void
    ) {
      engineListeners[event].add(listener)
      return () => this.off(event, listener)
    },
    off<T extends keyof AudioEngineEventMap>(
      event: T,
      listener: (data: AudioEngineEventMap[T]) => void
    ) {
      engineListeners[event].delete(listener)
    },
  }
  const recorder = {
    setFormat: vi.fn(),
    start: vi.fn((_stream?: MediaStream) => {}),
    stop: vi.fn(),
    cancel: vi.fn(),
    on<T extends keyof VideoRecorderEventMap>(
      event: T,
      listener: (data: VideoRecorderEventMap[T]) => void
    ) {
      recorderListeners[event].add(listener)
      return () => {
        recorderListeners[event].delete(listener)
      }
    },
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
    emitRecorderError,
    emitElapsed: (elapsedTime: number) =>
      recorderListeners.timeupdate.forEach((listener) =>
        listener({ elapsedTime })
      ),
    complete: () =>
      recorderListeners.complete.forEach((listener) =>
        listener({ blob, filename: 'recording.webm' })
      ),
    runFrame: (timestamp: number) => {
      const callbacks = [...frames.values()]
      frames.clear()
      callbacks.forEach((callback) => callback(timestamp))
    },
    stateListenerCount: () => engineListeners.statechange.size,
  }
}
