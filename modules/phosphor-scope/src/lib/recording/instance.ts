import { VideoRecorder } from '@videocontrol/video-core'
import { useAudioStore, useRecordingStore } from '@/stores'
import { createFrameDrawer } from './drawRecordingFrame'
import { createRecordingController } from './recordingController'
import type { PlayableCheck, RecordingController } from './recordingController'

const PLAYABLE_TIMEOUT_MS = 5000

/** Finds out whether the browser can decode a video frame from the file. */
async function checkPlayable(blob: Blob): Promise<PlayableCheck> {
  const url = URL.createObjectURL(blob)
  const video = document.createElement('video')
  let timeout: ReturnType<typeof setTimeout> | undefined

  try {
    return await new Promise<PlayableCheck>((resolve) => {
      video.onloadeddata = () =>
        resolve(video.videoWidth > 0 ? 'playable' : 'empty')
      video.onerror = () => resolve('empty')
      // A slow check must not discard a valid recording
      timeout = setTimeout(() => resolve('unverified'), PLAYABLE_TIMEOUT_MS)
      video.muted = true
      video.preload = 'auto'
      video.src = url
    })
  } finally {
    clearTimeout(timeout)
    video.onloadeddata = null
    video.onerror = null
    video.removeAttribute('src')
    URL.revokeObjectURL(url)
  }
}

interface Instance {
  controller: RecordingController
  recorder: VideoRecorder
}

function createInstance(): Instance {
  const { engine } = useAudioStore.getState()
  const { setPhase, setElapsedTime, setError, setNotice } =
    useRecordingStore.getState()
  const recorder = new VideoRecorder()

  const controller = createRecordingController({
    engine,
    recorder,
    createFrameDrawer: () => createFrameDrawer(engine, recorder),
    getFormat: () => useRecordingStore.getState().format,
    requestFrame: (callback) => requestAnimationFrame(callback),
    cancelFrame: (id) => cancelAnimationFrame(id),
    checkPlayable,
    save: (blob, filename) => VideoRecorder.downloadBlob(blob, filename),
    onPhase: setPhase,
    onElapsed: setElapsedTime,
    onError: setError,
    onNotice: setNotice,
  })
  return { controller, recorder }
}

let instance: Instance | null = null

/**
 * The app's only recording controller, shared by every control that starts or
 * stops a recording. Created on first use and kept for the life of the app.
 */
export function getRecordingController(): RecordingController {
  instance ??= createInstance()
  return instance.controller
}

/** The canvas that is being recorded, or null when nothing is. */
export function getRecordedPicture(): HTMLCanvasElement | null {
  if (useRecordingStore.getState().phase !== 'recording') return null
  return instance?.recorder.getRecordingCanvas() ?? null
}

/** Starts or stops a recording, showing an error if recording is unavailable. */
export function toggleRecording(): void {
  let controller: RecordingController
  try {
    controller = getRecordingController()
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    useRecordingStore
      .getState()
      .setError(`Could not set up recording: ${reason}`)
    return
  }
  controller.toggle()
}
