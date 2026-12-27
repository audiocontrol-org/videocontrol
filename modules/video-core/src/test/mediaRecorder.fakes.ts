import { vi } from 'vitest'
import type { Mock } from 'vitest'

export interface FakeMediaRecorder {
  state: RecordingState
  mimeType: string
  start: Mock<[], void>
  stop: Mock<[], void>
  ondataavailable: ((event: { data: Blob }) => void) | null
  onstop: (() => void) | null
  onerror: ((event: { type: string }) => void) | null
}

/**
 * Replaces what VideoRecorder needs from the browser: MediaRecorder,
 * MediaStream and the canvas that it creates.
 */
export function stubMediaRecorder() {
  let latest: FakeMediaRecorder | null = null

  let recordedType: string | null = null

  function createMediaRecorder(
    _stream?: MediaStream,
    options?: MediaRecorderOptions
  ): FakeMediaRecorder {
    const instance: FakeMediaRecorder = {
      state: 'inactive',
      mimeType: recordedType ?? options?.mimeType ?? '',
      start: vi.fn(() => {
        instance.state = 'recording'
      }),
      stop: vi.fn(() => {
        instance.state = 'inactive'
      }),
      ondataavailable: null,
      onstop: null,
      onerror: null,
    }
    latest = instance
    return instance
  }

  const MediaRecorder = Object.assign(vi.fn(createMediaRecorder), {
    isTypeSupported: vi.fn((_type: string) => true),
  })
  const videoTrack = { kind: 'video', stop: vi.fn() }
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({}),
    captureStream: vi.fn(() => ({ getVideoTracks: () => [videoTrack] })),
  }

  vi.stubGlobal('MediaRecorder', MediaRecorder)
  vi.stubGlobal('document', { createElement: vi.fn(() => canvas) })
  // Without arguments, this one has one audio track
  vi.stubGlobal(
    'MediaStream',
    vi.fn((tracks = [{ kind: 'audio', stop: vi.fn() }]) => ({
      getTracks: () => tracks,
      getAudioTracks: () => tracks,
    }))
  )

  return {
    MediaRecorder,
    createMediaRecorder,
    canvas,
    videoTrack,
    /** Makes the browser report another type than it was asked for. */
    recordsAs(mimeType: string): void {
      recordedType = mimeType
    },
    /** Each recording gets its own MediaRecorder; this returns the last one. */
    latest(): FakeMediaRecorder {
      if (!latest) throw new Error('No MediaRecorder was created')
      return latest
    },
  }
}
