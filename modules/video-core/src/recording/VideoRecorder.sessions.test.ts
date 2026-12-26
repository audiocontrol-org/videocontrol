import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest'
import { VideoRecorder } from './VideoRecorder'

interface MockMediaRecorderInstance {
  state: RecordingState
  start: Mock<[], void>
  stop: Mock<[], void>
  ondataavailable: ((event: { data: Blob }) => void) | null
  onstop: (() => void) | null
  onerror: ((event: { type: string }) => void) | null
}

function createMediaRecorder(): MockMediaRecorderInstance {
  const instance: MockMediaRecorderInstance = {
    state: 'inactive',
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
  latestMediaRecorder = instance
  return instance
}

// Each recording gets its own MediaRecorder; this is the latest one
let latestMediaRecorder: MockMediaRecorderInstance

const MockMediaRecorder = Object.assign(vi.fn(createMediaRecorder), {
  isTypeSupported: () => true,
})

const videoTrack = { kind: 'video', stop: vi.fn() }

const captureStream = vi.fn(() => ({ getVideoTracks: () => [videoTrack] }))

vi.stubGlobal('MediaRecorder', MockMediaRecorder)

vi.stubGlobal('document', {
  createElement: () => ({ getContext: () => ({}), captureStream }),
})

// jsdom has no MediaStream. Without arguments, this one has one audio track.
vi.stubGlobal(
  'MediaStream',
  vi.fn((tracks = [{ kind: 'audio', stop: vi.fn() }]) => ({
    getTracks: () => tracks,
    getAudioTracks: () => tracks,
  }))
)

function createAudioStream() {
  const stream = new MediaStream()
  const [track] = stream.getAudioTracks()
  if (!track) throw new Error('The mock stream has no audio track')
  return { stream, track }
}

function sendData(instance: MockMediaRecorderInstance, content: string): void {
  instance.ondataavailable?.({ data: new Blob([content]) })
}

// jsdom doesn't implement Blob.text()
function readBlob(blob: Blob): Promise<string | ArrayBuffer | null> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

describe('VideoRecorder recording sessions', () => {
  let recorder: VideoRecorder
  let onComplete: ReturnType<typeof vi.fn>
  let onError: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    recorder = new VideoRecorder()
    onComplete = vi.fn()
    onError = vi.fn()
    recorder.on('complete', onComplete)
    recorder.on('error', onError)
  })

  it('refuses to start while the previous recording is being finalized', () => {
    expect(recorder.isFinalizing).toBe(false)
    recorder.start()
    expect(recorder.isFinalizing).toBe(false)
    recorder.stop()

    expect(recorder.isRecording).toBe(false)
    expect(recorder.isFinalizing).toBe(true)
    expect(() => recorder.start()).toThrow('still being finalized')
    expect(MockMediaRecorder).toHaveBeenCalledTimes(1)
  })

  it('stops the tracks of a stream it refuses to record', () => {
    recorder.start()
    const whileRecording = createAudioStream()
    expect(() => recorder.start(whileRecording.stream)).toThrow(
      'Already recording'
    )
    expect(whileRecording.track.stop).toHaveBeenCalled()

    recorder.stop()
    const whileFinalizing = createAudioStream()
    expect(() => recorder.start(whileFinalizing.stream)).toThrow(
      'still being finalized'
    )
    expect(whileFinalizing.track.stop).toHaveBeenCalled()
    expect(videoTrack.stop).not.toHaveBeenCalled()
  })

  it('can record again once complete, without earlier data', async () => {
    recorder.start()
    const first = latestMediaRecorder
    sendData(first, 'first')
    recorder.stop()
    first.onstop?.()
    expect(recorder.isFinalizing).toBe(false)

    recorder.start()
    sendData(first, 'late')
    sendData(latestMediaRecorder, 'second')
    recorder.stop()
    latestMediaRecorder.onstop?.()

    expect(onComplete).toHaveBeenCalledTimes(2)
    expect(await readBlob(onComplete.mock.calls[0][0].blob)).toBe('first')
    expect(await readBlob(onComplete.mock.calls[1][0].blob)).toBe('second')
  })

  it('can record again from within the complete event', () => {
    const unsubscribe = recorder.on('complete', () => {
      unsubscribe()
      recorder.start()
    })
    recorder.start()
    sendData(latestMediaRecorder, 'video')
    recorder.stop()
    latestMediaRecorder.onstop?.()

    expect(recorder.isRecording).toBe(true)
  })

  it('names the file after the format that was recorded', () => {
    recorder.start()
    sendData(latestMediaRecorder, 'video')
    recorder.stop()
    recorder.setFormat('shorts')
    latestMediaRecorder.onstop?.()

    expect(onComplete.mock.calls[0][0].filename).toMatch(/^phosphor-youtube-/)
  })

  it('stops every track when the recording completes', () => {
    const { stream, track } = createAudioStream()
    recorder.start(stream)
    sendData(latestMediaRecorder, 'video')
    recorder.stop()
    expect(track.stop).not.toHaveBeenCalled()
    latestMediaRecorder.onstop?.()

    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(videoTrack.stop).toHaveBeenCalledTimes(1)
  })

  it('returns to idle when the browser ends the recording itself', () => {
    recorder.start()
    sendData(latestMediaRecorder, 'video')
    latestMediaRecorder.state = 'inactive'
    latestMediaRecorder.onstop?.()

    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(false)
  })

  it('emits error, not complete, when no data was captured', () => {
    recorder.start()
    recorder.stop()
    latestMediaRecorder.onstop?.()

    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledWith(
      new Error('Recording produced no data')
    )
    expect(onComplete).not.toHaveBeenCalled()
    expect(recorder.isFinalizing).toBe(false)
  })

  it('emits error once and stops tracks when MediaRecorder fails', () => {
    const { stream, track } = createAudioStream()
    recorder.start(stream)
    sendData(latestMediaRecorder, 'video')

    latestMediaRecorder.onerror?.({ type: 'error' })
    // Browsers deliver the remaining data between 'error' and 'stop'
    sendData(latestMediaRecorder, 'rest')
    latestMediaRecorder.onstop?.()

    expect(onError).toHaveBeenCalledTimes(1)
    expect(onComplete).not.toHaveBeenCalled()
    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(false)
    expect(recorder.isFinalizing).toBe(false)
  })

  it('cancel() discards the recording and stops tracks', () => {
    const { stream, track } = createAudioStream()
    recorder.start(stream)
    const cancelled = latestMediaRecorder
    sendData(cancelled, 'video')

    recorder.cancel()

    expect(cancelled.stop).toHaveBeenCalled()
    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(false)

    recorder.start()
    cancelled.onstop?.()
    expect(onComplete).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
    expect(recorder.isRecording).toBe(true)
  })

  it('cancel() discards a recording that is being finalized', () => {
    recorder.start()
    sendData(latestMediaRecorder, 'video')
    recorder.stop()

    recorder.cancel()
    latestMediaRecorder.onstop?.()

    expect(recorder.isFinalizing).toBe(false)
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('cancel() does nothing when idle', () => {
    expect(() => recorder.cancel()).not.toThrow()
    expect(recorder.isRecording).toBe(false)
  })

  it('releases tracks if MediaRecorder.start() throws', () => {
    MockMediaRecorder.mockImplementationOnce(() => {
      const instance = createMediaRecorder()
      instance.start.mockImplementation(() => {
        throw new Error('Cannot encode')
      })
      return instance
    })
    const { stream, track } = createAudioStream()

    expect(() => recorder.start(stream)).toThrow('Cannot encode')

    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(false)
    expect(() => recorder.start()).not.toThrow()
  })

  it('releases audio tracks if the canvas cannot be captured', () => {
    captureStream.mockImplementationOnce(() => {
      throw new Error('Cannot capture')
    })
    const { stream, track } = createAudioStream()

    expect(() => recorder.start(stream)).toThrow('Cannot capture')
    expect(track.stop).toHaveBeenCalled()
    expect(recorder.isRecording).toBe(false)
  })

  it('releases tracks if a start listener throws', () => {
    recorder.on('start', () => {
      throw new Error('Listener failed')
    })
    const { stream, track } = createAudioStream()

    expect(() => recorder.start(stream)).toThrow('Listener failed')
    expect(latestMediaRecorder.stop).toHaveBeenCalled()
    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(false)
  })

  it('keeps a replacement recording when the start listener that made it throws', () => {
    const replacement = createAudioStream()
    const unsubscribe = recorder.on('start', () => {
      unsubscribe()
      recorder.cancel()
      recorder.start(replacement.stream)
      throw new Error('Listener failed')
    })
    const original = createAudioStream()

    expect(() => recorder.start(original.stream)).toThrow('Listener failed')

    expect(original.track.stop).toHaveBeenCalledTimes(1)
    expect(replacement.track.stop).not.toHaveBeenCalled()
    expect(latestMediaRecorder.stop).not.toHaveBeenCalled()
    expect(recorder.isRecording).toBe(true)
  })

  it.each([
    {
      ending: 'failed',
      end: () => latestMediaRecorder.onerror?.({ type: 'error' }),
      errors: 1,
    },
    { ending: 'cancelled', end: () => recorder.cancel(), errors: 0 },
  ])(
    'late events from a $ending session do not reach a later one',
    async ({ end, errors }) => {
      recorder.start()
      const earlier = latestMediaRecorder
      sendData(earlier, 'earlier')
      end()

      const { stream, track } = createAudioStream()
      recorder.start(stream)
      sendData(earlier, 'late')
      earlier.onerror?.({ type: 'error' })
      earlier.onstop?.()

      expect(onError).toHaveBeenCalledTimes(errors)
      expect(recorder.isRecording).toBe(true)
      expect(track.stop).not.toHaveBeenCalled()

      sendData(latestMediaRecorder, 'later')
      recorder.stop()
      latestMediaRecorder.onstop?.()
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(await readBlob(onComplete.mock.calls[0][0].blob)).toBe('later')
    }
  )
})
