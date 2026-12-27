import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createAudioFile, stubAudioContext } from '../test'
import type { FakeAudioContext } from '../test'
import { AudioEngine } from './AudioEngine'

describe('AudioEngine', () => {
  let context: FakeAudioContext
  let engine: AudioEngine

  beforeEach(() => {
    context = stubAudioContext()
    engine = new AudioEngine()
  })

  describe('initialization', () => {
    it('should create with default config', () => {
      expect(engine).toBeDefined()
      expect(engine.isPlaying).toBe(false)
      expect(engine.isLoaded).toBe(false)
    })

    it('should accept custom FFT size', () => {
      const customEngine = new AudioEngine({ fftSize: 4096 })
      expect(customEngine).toBeDefined()
    })

    it('should accept custom smoothing', () => {
      const customEngine = new AudioEngine({ smoothingTimeConstant: 0.5 })
      expect(customEngine).toBeDefined()
    })

    it('should initialize audio context on init()', () => {
      engine.init()
      expect(AudioContext).toHaveBeenCalledWith({ sampleRate: 48_000 })
      expect(context.createAnalyser).toHaveBeenCalledTimes(2)
      expect(context.createChannelSplitter).toHaveBeenCalledWith(2)
    })

    it('should only initialize once', () => {
      engine.init()
      engine.init()
      expect(AudioContext).toHaveBeenCalledTimes(1)
    })
  })

  describe('state management', () => {
    it('should return correct initial state', () => {
      const state = engine.getState()
      expect(state).toEqual({
        isPlaying: false,
        isLoaded: false,
        duration: 0,
        currentTime: 0,
        fileName: null,
      })
    })

    it('should have correct initial property values', () => {
      expect(engine.isPlaying).toBe(false)
      expect(engine.isLoaded).toBe(false)
      expect(engine.duration).toBe(0)
      expect(engine.fileName).toBeNull()
    })
  })

  describe('file loading', () => {
    it('should initialize context when loading file', async () => {
      context.decodeAudioData.mockResolvedValue({ duration: 120 })

      const file = createAudioFile('test.mp3')
      await engine.loadFile(file)

      expect(AudioContext).toHaveBeenCalled()
      expect(context.decodeAudioData).toHaveBeenCalled()
      expect(engine.isLoaded).toBe(true)
      expect(engine.fileName).toBe('test.mp3')
      expect(engine.duration).toBe(120)
    })

    it('should emit loaded event', async () => {
      context.decodeAudioData.mockResolvedValue({ duration: 60 })

      const loadedHandler = vi.fn()
      engine.on('loaded', loadedHandler)

      const file = createAudioFile('song.wav')
      await engine.loadFile(file)

      expect(loadedHandler).toHaveBeenCalledWith({
        fileName: 'song.wav',
        duration: 60,
      })
    })

    it('should emit error on decode failure', async () => {
      const error = new Error('Decode failed')
      context.decodeAudioData.mockRejectedValue(error)

      const errorHandler = vi.fn()
      engine.on('error', errorHandler)

      const file = createAudioFile('bad.mp3')

      await expect(engine.loadFile(file)).rejects.toThrow('Decode failed')
      expect(errorHandler).toHaveBeenCalledWith(error)
    })
  })

  describe('event system', () => {
    it('should allow subscribing to events', () => {
      const handler = vi.fn()
      const unsubscribe = engine.on('statechange', handler)

      expect(typeof unsubscribe).toBe('function')
    })

    it('should allow unsubscribing from events', () => {
      const handler = vi.fn()
      const unsubscribe = engine.on('statechange', handler)

      unsubscribe()

      // Handler should not be called after unsubscribe
      engine.init()
      engine.stop() // This triggers statechange
      expect(handler).not.toHaveBeenCalled()
    })

    it('should emit statechange on stop', async () => {
      context.decodeAudioData.mockResolvedValue({ duration: 60 })

      const stateHandler = vi.fn()
      engine.on('statechange', stateHandler)

      const file = createAudioFile('test.mp3')
      await engine.loadFile(file)

      stateHandler.mockClear()
      engine.stop()

      expect(stateHandler).toHaveBeenCalled()
    })
  })

  describe('FFT configuration', () => {
    it('should accept valid FFT sizes', () => {
      engine.init()
      expect(() => engine.setFFTSize(1024)).not.toThrow()
      expect(() => engine.setFFTSize(2048)).not.toThrow()
      expect(() => engine.setFFTSize(4096)).not.toThrow()
    })

    it('should reject invalid FFT sizes', () => {
      engine.init()
      expect(() => engine.setFFTSize(1000)).toThrow()
      expect(() => engine.setFFTSize(16)).toThrow()
      expect(() => engine.setFFTSize(65536)).toThrow()
    })

    it('should accept valid smoothing values', () => {
      engine.init()
      expect(() => engine.setSmoothingTimeConstant(0)).not.toThrow()
      expect(() => engine.setSmoothingTimeConstant(0.5)).not.toThrow()
      expect(() => engine.setSmoothingTimeConstant(1)).not.toThrow()
    })

    it('should reject invalid smoothing values', () => {
      engine.init()
      expect(() => engine.setSmoothingTimeConstant(-0.1)).toThrow()
      expect(() => engine.setSmoothingTimeConstant(1.1)).toThrow()
    })
  })

  describe('analysis data', () => {
    it('should return null before initialization', () => {
      expect(engine.getAnalysisData()).toBeNull()
    })

    it('should return analysis data after initialization', () => {
      engine.init()
      const data = engine.getAnalysisData()
      expect(data).not.toBeNull()
      expect(data!.timeDomainLeft).toBeInstanceOf(Uint8Array)
      expect(data!.timeDomainRight).toBeInstanceOf(Uint8Array)
      expect(data!.frequencyData).toBeInstanceOf(Uint8Array)
    })
  })

  describe('cleanup', () => {
    it('should dispose resources', () => {
      engine.init()
      engine.dispose()

      expect(context.close).toHaveBeenCalled()
      expect(engine.getAudioContext()).toBeNull()
      expect(engine.getAudioBuffer()).toBeNull()
    })
  })
})
