import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createAudioFile, deferred, settle, stubAudioContext } from '../test'
import type { FakeAudioContext, FakeSource } from '../test'
import { AudioEngine } from './AudioEngine'

describe('AudioEngine playback', () => {
  let context: FakeAudioContext
  let engine: AudioEngine
  let onEnded: ReturnType<typeof vi.fn>
  let onError: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    context = stubAudioContext()
    engine = new AudioEngine()
    onEnded = vi.fn()
    onError = vi.fn()
    engine.on('ended', onEnded)
    engine.on('error', onError)
    await engine.loadFile(createAudioFile('song.wav'))
  })

  function sourceAt(index: number): FakeSource {
    const result = context.createBufferSource.mock.results[index]
    if (!result) throw new Error(`Source ${index} was never created`)
    return result.value
  }

  function endedHandlerOf(source: FakeSource): () => void {
    if (!source.onended) throw new Error('The source has no onended handler')
    return source.onended
  }

  function createDestination(): MediaStreamAudioDestinationNode {
    const destination = engine.createMediaStreamDestination()
    if (!destination) throw new Error('The engine has no audio context')
    return destination
  }

  /** Suspend the context and settle its resume() by hand. */
  function holdResume() {
    context.state = 'suspended'
    const resume = deferred()
    context.resume.mockReturnValueOnce(resume.promise)
    return {
      resolve: () => {
        context.state = 'running'
        resume.resolve()
      },
      reject: () => resume.reject(new Error('Not allowed')),
    }
  }

  describe('replaced sources', () => {
    it('ignores a late end event from a source replaced by seeking', () => {
      engine.play()
      const lateEnded = endedHandlerOf(sourceAt(0))

      engine.seek(1)

      expect(sourceAt(0).onended).toBeNull()
      lateEnded()
      expect(engine.isPlaying).toBe(true)
      expect(onEnded).not.toHaveBeenCalled()
    })

    it('ignores a late end event when recording starts during playback', () => {
      engine.play()
      const lateEnded = endedHandlerOf(sourceAt(0))

      engine.playForRecording(createDestination())

      expect(sourceAt(0).onended).toBeNull()
      lateEnded()
      expect(engine.isPlaying).toBe(true)
      expect(onEnded).not.toHaveBeenCalled()
    })

    it('reports the end of the current source and can play again', () => {
      engine.play()

      endedHandlerOf(sourceAt(0))()

      expect(onEnded).toHaveBeenCalledTimes(1)
      expect(engine.isPlaying).toBe(false)
      expect(engine.getCurrentTime()).toBe(0)

      engine.play()
      expect(engine.isPlaying).toBe(true)
      expect(sourceAt(1).start).toHaveBeenCalledWith(0, 0)
    })
  })

  it('stops playback that started while the next file was decoding', async () => {
    const decoding = deferred<{ duration: number }>()
    context.decodeAudioData.mockReturnValueOnce(decoding.promise)

    const loading = engine.loadFile(createAudioFile('next.wav'))
    await settle()
    engine.play()
    const states: boolean[] = []
    engine.on('statechange', (state) => states.push(state.isPlaying))
    decoding.resolve({ duration: 20 })
    await loading

    expect(sourceAt(0).stop).toHaveBeenCalledTimes(1)
    expect(states[0]).toBe(false)
    expect(engine.isPlaying).toBe(false)
    expect(engine.duration).toBe(20)
    expect(engine.getCurrentTime()).toBe(0)
  })

  it('keeps playing when the next file cannot be decoded', async () => {
    const decoding = deferred<{ duration: number }>()
    context.decodeAudioData.mockReturnValueOnce(decoding.promise)

    const loading = engine.loadFile(createAudioFile('notes.txt'))
    await settle()
    engine.play()
    decoding.reject(new Error('EncodingError'))
    await expect(loading).rejects.toThrow('EncodingError')

    expect(engine.isPlaying).toBe(true)
    expect(engine.fileName).toBe('song.wav')
  })

  describe('playForRecording', () => {
    it('connects the source to speakers, analysers and the recording destination', () => {
      const destination = createDestination()
      engine.playForRecording(destination)

      const splitter = context.createChannelSplitter.mock.results[0]?.value
      const source = sourceAt(0)
      expect(source.connect).toHaveBeenCalledWith(context.destination)
      expect(source.connect).toHaveBeenCalledWith(splitter)
      expect(source.connect).toHaveBeenCalledWith(destination)
    })

    it('analyses the recording with new analysers, which hold no earlier sound', () => {
      engine.play()
      const splitter = context.createChannelSplitter.mock.results[0]?.value
      splitter?.connect.mockClear()
      splitter?.disconnect.mockClear()

      engine.playForRecording(createDestination())
      engine.getAnalysisData()

      const [oldLeft, oldRight, left, right] =
        context.createAnalyser.mock.results.map((result) => result.value)
      expect(splitter?.disconnect).toHaveBeenCalledTimes(1)
      expect(splitter?.connect.mock.calls).toEqual([
        [left, 0],
        [right, 1],
      ])
      for (const analyser of [left, right]) {
        expect(analyser?.getByteTimeDomainData).toHaveBeenCalledTimes(1)
      }
      for (const analyser of [oldLeft, oldRight]) {
        expect(analyser?.getByteTimeDomainData).not.toHaveBeenCalled()
      }
    })

    it('starts recording playback at 0 even when paused at 5 seconds', () => {
      engine.play()
      context.currentTime = 5
      engine.pause()
      expect(engine.getCurrentTime()).toBe(5)

      engine.playForRecording(createDestination())

      expect(sourceAt(1).start).toHaveBeenCalledWith(0, 0)
      expect(engine.getCurrentTime()).toBe(0)
    })

    it('throws when no audio is loaded', () => {
      const destination = createDestination()
      const emptyEngine = new AudioEngine()
      expect(() => emptyEngine.playForRecording(destination)).toThrow(
        'no audio is loaded'
      )
    })

    it('playForRecording throws when the audio context is not running', () => {
      const destination = createDestination()
      context.state = 'suspended'

      expect(() => engine.playForRecording(destination)).toThrow(
        'audio context is suspended'
      )
      expect(context.createBufferSource).not.toHaveBeenCalled()
      expect(engine.isPlaying).toBe(false)
    })

    it('returns a cleanup that disconnects the source and stops playback', () => {
      const cleanup = engine.playForRecording(createDestination())

      cleanup()

      expect(sourceAt(0).stop).toHaveBeenCalledTimes(1)
      expect(sourceAt(0).disconnect).toHaveBeenCalledTimes(1)
      expect(engine.isPlaying).toBe(false)
    })

    it('replaces playback that a statechange listener starts meanwhile', () => {
      engine.play()
      const unsubscribe = engine.on('statechange', ({ isPlaying }) => {
        if (!isPlaying) engine.play()
      })
      const destination = createDestination()

      const cleanup = engine.playForRecording(destination)
      unsubscribe()

      expect(context.createBufferSource).toHaveBeenCalledTimes(3)
      expect(sourceAt(1).stop).toHaveBeenCalledTimes(1)
      expect(sourceAt(1).disconnect).toHaveBeenCalledTimes(1)
      expect(sourceAt(1).onended).toBeNull()
      expect(sourceAt(2).connect).toHaveBeenCalledWith(destination)
      expect(engine.isPlaying).toBe(true)

      cleanup()
      expect(sourceAt(2).stop).toHaveBeenCalledTimes(1)
      expect(engine.isPlaying).toBe(false)
    })

    it('a repeated cleanup leaves later playback alone', () => {
      const cleanup = engine.playForRecording(createDestination())
      cleanup()
      engine.play()

      cleanup()

      expect(engine.isPlaying).toBe(true)
      expect(sourceAt(1).stop).not.toHaveBeenCalled()
    })
  })

  describe('resume', () => {
    it('resolves once a suspended context is running', async () => {
      const held = holdResume()
      const resumed = engine.resume()
      held.resolve()
      await expect(resumed).resolves.toBeUndefined()
    })

    it('resume() rejects when the context refuses to resume', async () => {
      const held = holdResume()
      const resumed = engine.resume()
      held.reject()
      await expect(resumed).rejects.toThrow('Not allowed')
    })

    it('rejects when the context stays suspended after resuming', async () => {
      context.state = 'suspended'
      await expect(engine.resume()).rejects.toThrow(
        'audio context is suspended'
      )
    })

    it('rejects when there is no audio context', async () => {
      await expect(new AudioEngine().resume()).rejects.toThrow(
        'audio context is not initialized'
      )
    })
  })

  describe('play() while the context is suspended', () => {
    it('play() reports a refused resume through the error event', async () => {
      const held = holdResume()
      engine.play()

      held.reject()
      await settle()

      expect(engine.isPlaying).toBe(false)
      expect(sourceAt(0).stop).toHaveBeenCalled()
      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError).toHaveBeenCalledWith(new Error('Not allowed'))
    })

    it('keeps playing when the resume succeeds', async () => {
      const held = holdResume()
      engine.play()

      held.resolve()
      await settle()

      expect(engine.isPlaying).toBe(true)
      expect(context.createBufferSource).toHaveBeenCalledTimes(1)
      expect(onError).not.toHaveBeenCalled()
    })

    const newerActions: Array<{
      name: string
      act: () => void | Promise<void>
      currentTime: number
      fileName: string
    }> = [
      {
        name: 'pausing',
        act: () => {
          context.currentTime = 5
          engine.pause()
        },
        currentTime: 5,
        fileName: 'song.wav',
      },
      {
        name: 'stopping',
        act: () => engine.stop(),
        currentTime: 0,
        fileName: 'song.wav',
      },
      {
        name: 'loading another file',
        act: () => engine.loadFile(createAudioFile('other.wav')),
        currentTime: 0,
        fileName: 'other.wav',
      },
    ]

    for (const outcome of ['resolve', 'reject'] as const) {
      it.each(newerActions)(
        `a late ${outcome} does not disturb $name`,
        async ({ act, currentTime, fileName }) => {
          const held = holdResume()
          engine.play()
          await act()
          const onStateChange = vi.fn()
          engine.on('statechange', onStateChange)

          held[outcome]()
          await settle()

          expect(engine.getState()).toMatchObject({
            isPlaying: false,
            isLoaded: true,
            currentTime,
            fileName,
          })
          expect(onStateChange).not.toHaveBeenCalled()
          expect(onError).not.toHaveBeenCalled()
        }
      )
    }

    it('a late rejection does not stop playback started afterwards', async () => {
      const held = holdResume()
      engine.play()
      engine.stop()
      context.state = 'running'
      engine.play()

      held.reject()
      await settle()

      expect(engine.isPlaying).toBe(true)
      expect(onError).not.toHaveBeenCalled()
    })
  })
})
