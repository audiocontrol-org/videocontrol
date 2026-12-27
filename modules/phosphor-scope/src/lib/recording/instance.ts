import { VideoRecorder, errorMessage } from '@videocontrol/video-core'
import { createPictureSource } from '@/lib/picture/pictureSource'
import type { PictureSource } from '@/lib/picture/pictureSource'
import {
  useAudioStore,
  useFilmStore,
  useRecordingStore,
  useScopeStore,
} from '@/stores'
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
  picture: PictureSource
}

function createInstance(): Instance {
  const { engine } = useAudioStore.getState()
  const { setPhase, setElapsedTime, setError, setNotice } =
    useRecordingStore.getState()
  const recorder = new VideoRecorder()
  const getFormat = () => useRecordingStore.getState().format

  const picture = createPictureSource(() => ({
    // Choosing another format does not change a recording that is running
    format: recorder.isRecording ? recorder.format : getFormat(),
    // A recording's first picture is drawn before its own playback starts, when
    // earlier playback may still be running
    analysisData:
      engine.isPlaying && useRecordingStore.getState().phase !== 'starting'
        ? engine.getAnalysisData()
        : null,
    scope: useScopeStore.getState().params,
    film: useFilmStore.getState().params,
  }))

  const controller = createRecordingController({
    engine,
    recorder,
    createFrameDrawer: () => {
      picture.restart()
      return (timestamp) =>
        picture.drawFrame(recorder.getRecordingContext(), timestamp)
    },
    getFormat,
    now: () => performance.now(),
    requestFrame: (callback) => requestAnimationFrame(callback),
    cancelFrame: (id) => cancelAnimationFrame(id),
    checkPlayable,
    save: (blob, filename) => VideoRecorder.downloadBlob(blob, filename),
    onPhase: setPhase,
    onElapsed: setElapsedTime,
    onError: setError,
    onNotice: setNotice,
  })
  return { controller, picture }
}

let instance: Instance | null = null

/**
 * The app's only picture source and recording controller, shared by the page and
 * every control. Created on first use and kept for the life of the app.
 */
function getInstance(): Instance {
  instance ??= createInstance()
  return instance
}

/**
 * Puts the picture for an animation frame on the page. While recording, it is
 * the very picture that is recorded.
 */
export function drawPictureFrame(
  target: CanvasRenderingContext2D,
  timestamp: number
): void {
  getInstance().picture.drawFrame(target, timestamp)
}

/** Starts or stops a recording, showing an error if recording is unavailable. */
export function toggleRecording(): void {
  let controller: RecordingController
  try {
    controller = getInstance().controller
  } catch (error) {
    useRecordingStore
      .getState()
      .setError(`Could not set up recording: ${errorMessage(error)}`)
    return
  }
  controller.toggle()
}
