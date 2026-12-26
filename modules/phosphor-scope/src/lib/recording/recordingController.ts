import type {
  AudioEngine,
  AudioEngineState,
  VideoFormat,
  VideoRecorder,
} from '@videocontrol/video-core'

export type RecordingPhase = 'idle' | 'starting' | 'recording' | 'finalizing'

export interface RecordingDeps {
  engine: Pick<
    AudioEngine,
    | 'resume'
    | 'createMediaStreamDestination'
    | 'playForRecording'
    | 'on'
    | 'off'
  >
  recorder: Pick<
    VideoRecorder,
    'setFormat' | 'start' | 'stop' | 'cancel' | 'on'
  >
  /** Returns a drawer with new effect state; called once per recording. */
  createFrameDrawer: () => (timestamp: number) => void
  getFormat: () => VideoFormat
  requestFrame: (cb: (timestamp: number) => void) => number
  cancelFrame: (id: number) => void
  /** Rejects if the file has no decodable video. */
  checkPlayable: (blob: Blob) => Promise<void>
  save: (blob: Blob, filename: string) => void
  onPhase: (phase: RecordingPhase) => void
  onElapsed: (seconds: number) => void
  onError: (message: string) => void
}

export interface RecordingController {
  /** Never rejects: failures go to onError. */
  start(): Promise<void>
  stop(): void
  toggle(): void
}

/** What must be released when a recording ends, however it ends. */
interface ActiveRecording {
  stopPlayback: () => void
  frameId: number
}

function reasonFor(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Coordinates audio playback, frame drawing and the video recorder, so that a
 * recording has one owner whichever control starts or stops it.
 */
export function createRecordingController(
  deps: RecordingDeps
): RecordingController {
  const { engine, recorder } = deps

  let phase: RecordingPhase = 'idle'
  let startAttempt = 0
  let active: ActiveRecording | null = null

  function setPhase(next: RecordingPhase): void {
    phase = next
    deps.onPhase(next)
  }

  /** Runs at most once per recording. */
  function release(): void {
    if (!active) return
    const { stopPlayback, frameId } = active
    active = null

    // Unsubscribe first: stopping playback emits 'statechange' synchronously
    engine.off('statechange', stopWhenPlaybackStops)
    deps.cancelFrame(frameId)
    stopPlayback()
  }

  function fail(message: string): void {
    setPhase('idle')
    release()
    deps.onError(message)
  }

  function stopWhenPlaybackStops(state: AudioEngineState): void {
    if (!state.isPlaying) stop()
  }

  /** Acquires everything in one synchronous step, or nothing at all. */
  function beginRecording(): void {
    let recorderStarted = false
    try {
      recorder.setFormat(deps.getFormat())
      const drawFrame = deps.createFrameDrawer()

      const destination = engine.createMediaStreamDestination()
      if (!destination) {
        throw new Error('no audio is loaded')
      }
      recorder.start(destination.stream)
      recorderStarted = true

      const stopPlayback = engine.playForRecording(destination)
      // Subscribed after playForRecording, which emits a stopped state first
      engine.on('statechange', stopWhenPlaybackStops)

      const recording: ActiveRecording = { stopPlayback, frameId: 0 }
      const onFrame = (timestamp: number) => {
        if (active !== recording) return
        try {
          drawFrame(timestamp)
        } catch (error) {
          recorder.cancel()
          fail(
            `Recording stopped and was not saved: could not draw the video (${reasonFor(error)})`
          )
          return
        }
        recording.frameId = deps.requestFrame(onFrame)
      }
      active = recording
      recording.frameId = deps.requestFrame(onFrame)
    } catch (error) {
      if (recorderStarted) recorder.cancel()
      fail(`Could not start recording: ${reasonFor(error)}`)
      return
    }

    deps.onElapsed(0)
    setPhase('recording')
  }

  async function start(): Promise<void> {
    if (phase === 'finalizing') {
      deps.onError(
        'The last recording was still being saved, so a new one was not started. Try again.'
      )
      return
    }
    if (phase !== 'idle') return

    const attempt = ++startAttempt
    const isCancelled = () => attempt !== startAttempt
    setPhase('starting')

    try {
      await engine.resume()
    } catch (error) {
      if (!isCancelled()) {
        fail(
          `Could not start audio for the recording. Click the page and try again. (${reasonFor(error)})`
        )
      }
      return
    }

    if (!isCancelled()) beginRecording()
  }

  function stop(): void {
    if (phase === 'starting') {
      startAttempt++
      setPhase('idle')
    } else if (phase === 'recording') {
      setPhase('finalizing')
      release()
      recorder.stop()
    }
  }

  function toggle(): void {
    if (phase === 'starting' || phase === 'recording') {
      stop()
    } else {
      void start()
    }
  }

  async function saveRecording(blob: Blob, filename: string): Promise<void> {
    try {
      await deps.checkPlayable(blob)
    } catch {
      fail('Recording was too short to contain any video')
      return
    }

    try {
      deps.save(blob, filename)
    } catch (error) {
      fail(`Could not save the recording: ${reasonFor(error)}`)
      return
    }
    setPhase('idle')
  }

  recorder.on('timeupdate', ({ elapsedTime }) => deps.onElapsed(elapsedTime))

  recorder.on('complete', ({ blob, filename }) => {
    // The browser can end a recording by itself, for example if a track ends
    if (phase === 'recording') {
      setPhase('finalizing')
      release()
    }
    void saveRecording(blob, filename)
  })

  recorder.on('error', (error) => {
    // A failure to start is also thrown, and reported where it is caught
    if (phase === 'starting') return
    fail(
      `Recording failed and was not saved. Try recording again. (${error.message})`
    )
  })

  return { start, stop, toggle }
}
