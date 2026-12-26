import { VideoRecorder } from '@videocontrol/video-core'
import { useAudioStore, useRecordingStore } from '@/stores'
import { createFrameDrawer } from './drawRecordingFrame'
import { createRecordingController } from './recordingController'
import type { RecordingController } from './recordingController'

const PLAYABLE_TIMEOUT_MS = 5000

/** Rejects unless the browser can decode a video frame from the file. */
async function checkPlayable(blob: Blob): Promise<void> {
  const url = URL.createObjectURL(blob)
  const video = document.createElement('video')
  let timeout: ReturnType<typeof setTimeout> | undefined

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => {
        if (video.videoWidth > 0) {
          resolve()
        } else {
          reject(new Error('The recording has no video'))
        }
      }
      video.onerror = () =>
        reject(new Error('The recording could not be decoded'))
      timeout = setTimeout(
        () => reject(new Error('The recording took too long to decode')),
        PLAYABLE_TIMEOUT_MS
      )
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

function createInstance(): RecordingController {
  const { engine } = useAudioStore.getState()
  const { setPhase, setElapsedTime, setError } = useRecordingStore.getState()
  const recorder = new VideoRecorder()

  return createRecordingController({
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
  })
}

let instance: RecordingController | null = null

/**
 * The app's only recording controller, shared by every control that starts or
 * stops a recording. Created on first use and kept for the life of the app.
 */
export function getRecordingController(): RecordingController {
  instance ??= createInstance()
  return instance
}
