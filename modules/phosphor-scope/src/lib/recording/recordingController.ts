import { errorMessage, formatElapsedTime } from '@videocontrol/video-core'
import type {
  AudioEngine,
  AudioEngineState,
  RecordingFileType,
  VideoFormat,
  VideoRecorder,
} from '@videocontrol/video-core'

export type RecordingPhase = 'idle' | 'starting' | 'recording' | 'finalizing'

/**
 * 'empty': there is no video to decode. 'unverified': the check did not finish
 * in time, which says nothing about the file.
 */
export type PlayableCheck = 'playable' | 'empty' | 'unverified'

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
  /** Starts a new picture and returns what draws it; called once per recording. */
  createFrameDrawer: () => (timestamp: number) => void
  getFormat: () => VideoFormat
  /** The time now, on the clock of the frame timestamps. */
  now: () => number
  requestFrame: (cb: (timestamp: number) => void) => number
  cancelFrame: (id: number) => void
  checkPlayable: (blob: Blob) => Promise<PlayableCheck>
  save: (blob: Blob, filename: string) => void
  onPhase: (phase: RecordingPhase) => void
  onElapsed: (seconds: number) => void
  onError: (message: string) => void
  /** The file was saved, but something needs saying. */
  onNotice: (message: string) => void
}

export interface RecordingController {
  /** Never rejects: failures go to onError. */
  start(): Promise<void>
  stop(): void
  toggle(): void
  /** To call if frames will not come while the page is hidden. */
  warnToStayVisible(): void
}

const WEBM_NOTICE =
  'This browser cannot record MP4, so the file is WebM. Instagram does not accept WebM files. Record in a current Chrome to get MP4.'

const KEEP_VISIBLE_NOTICE =
  'Keep this tab visible while it records, or the picture will stand still. The part of the app that draws in hidden tabs did not load. Reload the page to try again.'

/** Without a new picture for this long, the video visibly stands still. */
const STANDSTILL_MS = 500

/** What must be released when a recording ends, however it ends. */
interface ActiveRecording {
  stopPlayback: () => void
  frameId: number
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
  /** Why drawing ended the current recording early, if it did. */
  let drawingFailure: string | null = null
  let fileType: RecordingFileType | null = null
  let mustStayVisible = false
  let startedAt = 0
  let lastFrameAt = 0
  /** From when to when the picture stood still. */
  let standstills: { from: number; to: number }[] = []

  function setPhase(next: RecordingPhase): void {
    phase = next
    deps.onPhase(next)
  }

  /** What the user must know about the file, during the recording and after. */
  function describeFile(): string[] {
    const notices: string[] = []
    if (fileType === 'webm') notices.push(WEBM_NOTICE)
    if (standstills.length > 0) {
      const times = standstills.map((standstill) =>
        [standstill.from, standstill.to]
          .map((time) => formatElapsedTime((time - startedAt) / 1000))
          .join(' to ')
      )
      notices.push(
        `The picture stood still from ${times.join(' and from ')}, because the browser paused drawing. Keep this tab visible while it records.`
      )
    }
    return notices
  }

  function showNotices(notices: string[]): void {
    if (notices.length > 0) deps.onNotice(notices.join(' '))
  }

  function showRecordingNotices(): void {
    const notices = describeFile()
    if (mustStayVisible) notices.push(KEEP_VISIBLE_NOTICE)
    showNotices(notices)
  }

  /** Notes the time of a frame, and any standstill that ends with it. */
  function noteFrame(timestamp: number): void {
    const previous = lastFrameAt
    lastFrameAt = timestamp
    if (timestamp - previous < STANDSTILL_MS) return
    // Single pictures, far apart, are one long standstill
    const last = standstills.at(-1)
    if (last?.to === previous) last.to = timestamp
    else standstills.push({ from: previous, to: timestamp })
    showNotices(describeFile())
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
  function beginRecording(isCancelled: () => boolean): void {
    let recorderStarted = false
    drawingFailure = null
    standstills = []
    try {
      recorder.setFormat(deps.getFormat())
      const drawFrame = deps.createFrameDrawer()

      const destination = engine.createMediaStreamDestination()
      if (!destination) {
        throw new Error('no audio is loaded')
      }
      startedAt = lastFrameAt = deps.now()
      recorder.start(destination.stream, () => drawFrame(startedAt))
      recorderStarted = true

      const stopPlayback = engine.playForRecording(destination)
      // Subscribed after playForRecording, which emits a stopped state first
      engine.on('statechange', stopWhenPlaybackStops)

      const recording: ActiveRecording = { stopPlayback, frameId: 0 }
      const onFrame = (timestamp: number) => {
        if (active !== recording) return
        noteFrame(timestamp)
        try {
          drawFrame(timestamp)
        } catch (error) {
          // Keep what has been recorded so far
          drawingFailure = errorMessage(error)
          stop()
          return
        }
        recording.frameId = deps.requestFrame(onFrame)
      }
      active = recording
      recording.frameId = deps.requestFrame(onFrame)
      deps.onElapsed(0)
    } catch (error) {
      if (recorderStarted) recorder.cancel()
      if (isCancelled()) {
        release()
      } else {
        fail(`Could not start recording: ${errorMessage(error)}`)
      }
      return
    }

    // A listener called above may have stopped the recording already
    if (isCancelled()) {
      recorder.cancel()
      release()
      return
    }
    setPhase('recording')
    // Before a long recording, not only once it is saved
    showRecordingNotices()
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
          `Could not start audio for the recording. Click the page and try again. (${errorMessage(error)})`
        )
      }
      return
    }

    if (!isCancelled()) beginRecording(isCancelled)
  }

  function stop(): void {
    if (phase === 'starting') {
      startAttempt++
      setPhase('idle')
    } else if (phase === 'recording') {
      noteFrame(deps.now())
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
    let check: PlayableCheck
    try {
      check = await deps.checkPlayable(blob)
    } catch {
      // The check itself failed, so the file may still be good
      check = 'unverified'
    }

    if (check === 'empty') {
      const cause = drawingFailure
        ? `. The video could not be drawn (${drawingFailure})`
        : ''
      fail(`Recording was too short to contain any video${cause}`)
      return
    }

    try {
      deps.save(blob, filename)
    } catch (error) {
      fail(`Could not save the recording: ${errorMessage(error)}`)
      return
    }
    setPhase('idle')

    const notices = describeFile()
    if (drawingFailure) {
      notices.push(
        `Recording stopped early because the video could not be drawn (${drawingFailure}). The part before that was saved.`
      )
    }
    if (check === 'unverified') {
      notices.push(
        'The recording was saved, but it could not be checked. Play the file to make sure it is complete.'
      )
    }
    showNotices(notices)
  }

  recorder.on('start', (started) => {
    fileType = started.fileType
  })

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
    if (phase !== 'recording' && phase !== 'finalizing') return
    fail(
      `Recording failed and was not saved. Try recording again. (${error.message})`
    )
  })

  function warnToStayVisible(): void {
    mustStayVisible = true
    if (phase === 'recording') showRecordingNotices()
  }

  return { start, stop, toggle, warnToStayVisible }
}
