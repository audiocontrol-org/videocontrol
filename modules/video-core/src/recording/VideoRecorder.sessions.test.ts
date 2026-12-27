import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest'
import { stubMediaRecorder } from '../test'
import type { FakeMediaRecorder } from '../test'
import { VideoRecorder } from './VideoRecorder'

let browser: ReturnType<typeof stubMediaRecorder>

function createAudioStream() {
  const stream = new MediaStream()
  const [track] = stream.getAudioTracks()
  if (!track) throw new Error('The mock stream has no audio track')
  return { stream, track }
}

function sendData(instance: FakeMediaRecorder, content: string): void {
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
    browser = stubMediaRecorder()
    recorder = new VideoRecorder()
    onComplete = vi.fn()
    onError = vi.fn()
    recorder.on('complete', onComplete)
    recorder.on('error', onError)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('refuses to start while the previous recording is being finalized', () => {
    expect(recorder.isFinalizing).toBe(false)
    recorder.start()
    expect(recorder.isFinalizing).toBe(false)
    recorder.stop()

    expect(recorder.isRecording).toBe(false)
    expect(recorder.isFinalizing).toBe(true)
    expect(() => recorder.start()).toThrow('still being finalized')
    expect(browser.MediaRecorder).toHaveBeenCalledTimes(1)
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
    expect(browser.videoTrack.stop).not.toHaveBeenCalled()
  })

  it('can record again once complete, without earlier data', async () => {
    recorder.start()
    const first = browser.latest()
    sendData(first, 'first')
    recorder.stop()
    first.onstop?.()
    expect(recorder.isFinalizing).toBe(false)

    recorder.start()
    sendData(first, 'late')
    sendData(browser.latest(), 'second')
    recorder.stop()
    browser.latest().onstop?.()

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
    sendData(browser.latest(), 'video')
    recorder.stop()
    browser.latest().onstop?.()

    expect(recorder.isRecording).toBe(true)
  })

  it('names the file after the format that was recorded', () => {
    recorder.start()
    sendData(browser.latest(), 'video')
    recorder.stop()
    recorder.setFormat('shorts')
    browser.latest().onstop?.()

    expect(onComplete.mock.calls[0][0].filename).toMatch(/^phosphor-youtube-/)
  })

  it('draws the first frame on the sized canvas before it captures', () => {
    const drawFirstFrame = vi.fn(() => {
      expect(browser.canvas.width).toBe(1920)
      expect(browser.canvas.captureStream).not.toHaveBeenCalled()
    })
    recorder.start(undefined, drawFirstFrame)

    expect(drawFirstFrame).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(true)
  })

  it('captures every change of the canvas, not samples at a fixed rate', () => {
    recorder.start()

    expect(browser.canvas.captureStream.mock.calls).toEqual([[]])
  })

  it('releases audio tracks if the first frame cannot be drawn', () => {
    const { stream, track } = createAudioStream()
    const fail = () => {
      throw new Error('canvas lost')
    }

    expect(() => recorder.start(stream, fail)).toThrow('canvas lost')
    expect(track.stop).toHaveBeenCalled()
    expect(recorder.isRecording).toBe(false)
  })

  it('stops every track when the recording completes', () => {
    const { stream, track } = createAudioStream()
    recorder.start(stream)
    sendData(browser.latest(), 'video')
    recorder.stop()
    expect(track.stop).not.toHaveBeenCalled()
    browser.latest().onstop?.()

    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(browser.videoTrack.stop).toHaveBeenCalledTimes(1)
  })

  it('returns to idle when the browser ends the recording itself', () => {
    recorder.start()
    sendData(browser.latest(), 'video')
    browser.latest().state = 'inactive'
    browser.latest().onstop?.()

    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(false)
  })

  it('emits error, not complete, when no data was captured', () => {
    recorder.start()
    recorder.stop()
    browser.latest().onstop?.()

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
    sendData(browser.latest(), 'video')

    browser.latest().onerror?.({ type: 'error' })
    // Browsers deliver the remaining data between 'error' and 'stop'
    sendData(browser.latest(), 'rest')
    browser.latest().onstop?.()

    expect(onError).toHaveBeenCalledTimes(1)
    expect(onComplete).not.toHaveBeenCalled()
    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(browser.videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(false)
    expect(recorder.isFinalizing).toBe(false)
  })

  it('cancel() discards the recording and stops tracks', () => {
    const { stream, track } = createAudioStream()
    recorder.start(stream)
    const cancelled = browser.latest()
    sendData(cancelled, 'video')

    recorder.cancel()

    expect(cancelled.stop).toHaveBeenCalled()
    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(browser.videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(false)

    recorder.start()
    cancelled.onstop?.()
    expect(onComplete).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
    expect(recorder.isRecording).toBe(true)
  })

  it('cancel() discards a recording that is being finalized', () => {
    recorder.start()
    sendData(browser.latest(), 'video')
    recorder.stop()

    recorder.cancel()
    browser.latest().onstop?.()

    expect(recorder.isFinalizing).toBe(false)
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('cancel() does nothing when idle', () => {
    expect(() => recorder.cancel()).not.toThrow()
    expect(recorder.isRecording).toBe(false)
  })

  it('releases tracks if MediaRecorder.start() throws', () => {
    browser.MediaRecorder.mockImplementationOnce((...args) => {
      const instance = browser.createMediaRecorder(...args)
      instance.start.mockImplementation(() => {
        throw new Error('Cannot encode')
      })
      return instance
    })
    const { stream, track } = createAudioStream()

    expect(() => recorder.start(stream)).toThrow('Cannot encode')

    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(browser.videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(recorder.isRecording).toBe(false)
    expect(() => recorder.start()).not.toThrow()
  })

  it('stops capturing only after the last picture can have arrived', () => {
    vi.useFakeTimers()
    recorder.start()
    recorder.stop()
    expect(browser.latest().stop).not.toHaveBeenCalled()

    vi.runOnlyPendingTimers()
    expect(browser.latest().stop).toHaveBeenCalledTimes(1)
  })

  it('a late stop does not reach the recording after a cancelled one', () => {
    vi.useFakeTimers()
    recorder.start()
    recorder.stop()
    recorder.cancel()
    recorder.start()

    vi.advanceTimersByTime(1000)
    expect(browser.latest().stop).not.toHaveBeenCalled()
    expect(recorder.isRecording).toBe(true)
  })

  it.each([
    [
      'canvas.captureStream',
      () => Reflect.deleteProperty(browser.canvas, 'captureStream'),
    ],
    ['MediaRecorder', () => vi.stubGlobal('MediaRecorder', undefined)],
  ])(
    'says so if the browser has no %s, before anything is drawn',
    (feature, remove) => {
      const { stream, track } = createAudioStream()
      const drawFirstFrame = vi.fn()
      remove()

      expect(() => recorder.start(stream, drawFirstFrame)).toThrow(
        `This browser cannot record video, because it has no ${feature}`
      )
      expect(drawFirstFrame).not.toHaveBeenCalled()
      expect(browser.canvas.width).toBe(0)
      expect(track.stop).toHaveBeenCalledTimes(1)
      expect(recorder.isRecording).toBe(false)
    }
  )

  it('releases audio tracks if the canvas cannot be captured', () => {
    browser.canvas.captureStream.mockImplementationOnce(() => {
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
    expect(browser.latest().stop).toHaveBeenCalled()
    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(browser.videoTrack.stop).toHaveBeenCalledTimes(1)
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
    expect(browser.latest().stop).not.toHaveBeenCalled()
    expect(recorder.isRecording).toBe(true)
  })

  it.each([
    {
      ending: 'failed',
      end: () => browser.latest().onerror?.({ type: 'error' }),
      errors: 1,
    },
    { ending: 'cancelled', end: () => recorder.cancel(), errors: 0 },
  ])(
    'late events from a $ending session do not reach a later one',
    async ({ end, errors }) => {
      recorder.start()
      const earlier = browser.latest()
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

      sendData(browser.latest(), 'later')
      recorder.stop()
      browser.latest().onstop?.()
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(await readBlob(onComplete.mock.calls[0][0].blob)).toBe('later')
    }
  )
})
