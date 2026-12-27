import { describe, it, expect, beforeEach, vi } from 'vitest'
import { stubMediaRecorder } from '../test'
import { VideoRecorder } from './VideoRecorder'
import type { VideoFormat } from '../types'

describe('VideoRecorder', () => {
  let browser: ReturnType<typeof stubMediaRecorder>
  let recorder: VideoRecorder

  beforeEach(() => {
    browser = stubMediaRecorder()
    recorder = new VideoRecorder()
  })

  describe('initialization', () => {
    it('should create with default config', () => {
      expect(recorder).toBeDefined()
      expect(recorder.isRecording).toBe(false)
      expect(recorder.format).toBe('youtube')
    })

    it('should accept custom frame rate', () => {
      const customRecorder = new VideoRecorder({ frameRate: 30 })
      expect(customRecorder).toBeDefined()
    })

    it('should accept custom bitrate', () => {
      const customRecorder = new VideoRecorder({
        videoBitsPerSecond: 10_000_000,
      })
      expect(customRecorder).toBeDefined()
    })

    it('should create recording canvas', () => {
      expect(document.createElement).toHaveBeenCalledWith('canvas')
      expect(recorder.getRecordingCanvas()).toBeDefined()
      expect(recorder.getRecordingContext()).toBeDefined()
    })
  })

  describe('format management', () => {
    it('should default to youtube format', () => {
      expect(recorder.format).toBe('youtube')
    })

    it('should allow changing format', () => {
      recorder.setFormat('shorts')
      expect(recorder.format).toBe('shorts')
    })

    it('should return correct dimensions for each format', () => {
      const formats: VideoFormat[] = [
        'youtube',
        'shorts',
        'instagram',
        'square',
      ]
      const expected = [
        { width: 1920, height: 1080 },
        { width: 1080, height: 1920 },
        { width: 1080, height: 1350 },
        { width: 1080, height: 1080 },
      ]

      formats.forEach((format, i) => {
        recorder.setFormat(format)
        expect(recorder.getFormatDimensions()).toEqual(expected[i])
      })
    })

    it('should throw when changing format while recording', () => {
      recorder.start()
      expect(() => recorder.setFormat('shorts')).toThrow(
        'Cannot change format while recording'
      )
    })
  })

  describe('recording lifecycle', () => {
    it('should start recording', () => {
      const startHandler = vi.fn()
      recorder.on('start', startHandler)

      recorder.start()

      expect(recorder.isRecording).toBe(true)
      expect(browser.latest().start).toHaveBeenCalled()
      expect(startHandler).toHaveBeenCalledWith({ format: 'youtube' })
    })

    it('should configure canvas dimensions on start', () => {
      recorder.setFormat('shorts')
      recorder.start()

      expect(browser.canvas.width).toBe(1080)
      expect(browser.canvas.height).toBe(1920)
    })

    it('should throw when starting while already recording', () => {
      recorder.start()
      expect(() => recorder.start()).toThrow('Already recording')
    })

    it('should stop recording', () => {
      const stopHandler = vi.fn()
      recorder.on('stop', stopHandler)

      recorder.start()
      recorder.stop()

      expect(recorder.isRecording).toBe(false)
      expect(browser.latest().stop).toHaveBeenCalled()
      expect(stopHandler).toHaveBeenCalled()
    })

    it('should handle stop when not recording', () => {
      expect(() => recorder.stop()).not.toThrow()
    })

    it('should merge audio stream when provided', () => {
      const audioStream = new MediaStream()
      const tracks = [browser.videoTrack, ...audioStream.getAudioTracks()]

      recorder.start(audioStream)

      expect(MediaStream).toHaveBeenLastCalledWith(tracks)
    })
  })

  describe('state management', () => {
    it('should return correct initial state', () => {
      const state = recorder.getState()
      expect(state).toEqual({
        isRecording: false,
        format: 'youtube',
        elapsedTime: 0,
      })
    })

    it('should update state when recording', () => {
      recorder.start()
      const state = recorder.getState()
      expect(state.isRecording).toBe(true)
    })

    it('should format elapsed time correctly', () => {
      expect(recorder.getElapsedTimeFormatted()).toBe('00:00')
    })
  })

  describe('codec detection', () => {
    it('should prefer VP9 codec', () => {
      recorder.start()
      expect(MediaRecorder).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          mimeType: 'video/webm;codecs=vp9,opus',
        })
      )
    })

    it('should fall back to VP8 if VP9 not supported', () => {
      browser.MediaRecorder.isTypeSupported.mockImplementation(
        (type: string) => type === 'video/webm;codecs=vp8,opus'
      )

      const recorder2 = new VideoRecorder()
      recorder2.start()

      expect(MediaRecorder).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          mimeType: 'video/webm;codecs=vp8,opus',
        })
      )
    })
  })

  describe('events', () => {
    it('should emit complete event with blob on stop', () => {
      const completeHandler = vi.fn()
      recorder.on('complete', completeHandler)

      recorder.start()

      // Simulate data available
      const mockBlob = new Blob(['video data'], { type: 'video/webm' })
      browser.latest().ondataavailable?.({ data: mockBlob })

      // Simulate stop
      browser.latest().onstop?.()

      expect(completeHandler).toHaveBeenCalledWith({
        blob: expect.any(Blob),
        filename: expect.stringMatching(/^phosphor-youtube-\d+\.webm$/),
      })
    })

    it('should allow unsubscribing from events', () => {
      const handler = vi.fn()
      const unsubscribe = recorder.on('start', handler)

      unsubscribe()
      recorder.start()

      expect(handler).not.toHaveBeenCalled()
    })
  })

  describe('static methods', () => {
    it('should download blob', () => {
      const mockBlob = new Blob(['test'], { type: 'video/webm' })
      const mockAnchor = { href: '', download: '', click: vi.fn() }
      vi.stubGlobal('document', { createElement: () => mockAnchor })
      vi.stubGlobal('URL', {
        createObjectURL: vi.fn(() => 'blob:mock-url'),
        revokeObjectURL: vi.fn(),
      })

      VideoRecorder.downloadBlob(mockBlob, 'test.webm')

      expect(URL.createObjectURL).toHaveBeenCalledWith(mockBlob)
      expect(mockAnchor.download).toBe('test.webm')
      expect(mockAnchor.click).toHaveBeenCalled()
      expect(URL.revokeObjectURL).toHaveBeenCalled()
    })
  })

  describe('cleanup', () => {
    it('should dispose resources', () => {
      recorder.start()
      recorder.dispose()

      expect(recorder.isRecording).toBe(false)
    })
  })
})
