import { VideoRecorder, errorMessage } from '@videocontrol/video-core'
import { getFrameImage } from '@/lib/frame'
import { createPictureSource } from '@/lib/picture/pictureSource'
import type { PictureSource } from '@/lib/picture/pictureSource'
import {
  useAudioStore,
  useFilmStore,
  useRecordingStore,
  useScopeStore,
} from '@/stores'
import { createFrameRequester } from './frameRequester'
import { createRecordingController } from './recordingController'
import type { PlayableCheck, RecordingController } from './recordingController'

/**
 * Enough for fine film grain. Encoders write 40 to 80 % of it at 24 pictures per
 * second, and more makes large files with only slightly sharper grain.
 */
const VIDEO_BITRATE = 12_000_000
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

/** Connects a frame requester to this page and to a timer in a worker. */
function createPageFrameRequester(onTimerFailure: () => void) {
  const timer = new Worker(new URL('./timer.worker.ts', import.meta.url), {
    type: 'module',
  })
  const { requestFrame, cancelFrame, onTimer } = createFrameRequester({
    requestAnimationFrame: (callback) => requestAnimationFrame(callback),
    cancelAnimationFrame: (id) => cancelAnimationFrame(id),
    requestTimer: (request) => timer.postMessage(request),
    now: () => performance.now(),
    isHidden: () => document.hidden,
  })
  timer.onerror = onTimerFailure
  timer.onmessage = ({ data }: MessageEvent<number>) => onTimer(data)
  return { requestFrame, cancelFrame }
}

interface Instance {
  controller: RecordingController
  picture: PictureSource
}

function createInstance(): Instance {
  const { engine } = useAudioStore.getState()
  const { setPhase, setElapsedTime, setError, setNotice } =
    useRecordingStore.getState()
  const recorder = new VideoRecorder({
    videoBitsPerSecond: VIDEO_BITRATE,
  })
  const getFormat = () => useRecordingStore.getState().format

  const readSettings = () => ({
    // Choosing another format does not change a recording that is running
    format: recorder.isRecording ? recorder.format : getFormat(),
    scope: useScopeStore.getState().params,
    film: useFilmStore.getState().params,
  })
  // A recording's first picture is drawn before its own playback starts, when
  // earlier playback may still be running
  const readSound = () =>
    engine.isPlaying && useRecordingStore.getState().phase !== 'starting'
      ? engine.getAnalysisData()
      : null
  const picture = createPictureSource(readSettings, readSound, getFrameImage())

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
    ...createPageFrameRequester(() => controller.warnToStayVisible()),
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
