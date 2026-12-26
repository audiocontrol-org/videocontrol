import { describe, it, expect, beforeEach, vi } from 'vitest'
import { AudioEngine } from './AudioEngine'

interface MockSource {
  buffer: AudioBuffer | null
  onended: (() => void) | null
  connect: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
}

const createSource = (): MockSource => ({
  buffer: null,
  onended: null,
  connect: vi.fn(),
  disconnect: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
})

const createContext = (state: AudioContextState) => ({
  state,
  currentTime: 0,
  destination: { name: 'speakers' },
  createAnalyser: vi.fn(() => ({ frequencyBinCount: 1024 })),
  createChannelSplitter: vi.fn(() => ({ connect: vi.fn() })),
  createBufferSource: vi.fn(createSource),
  createMediaStreamDestination: vi.fn(() => ({ name: 'recording' })),
  decodeAudioData: vi.fn(() => Promise.resolve({ duration: 10 })),
  resume: vi.fn(() => Promise.resolve()),
  close: vi.fn(),
})

function createFile(name: string): File {
  const file = new File(['audio data'], name, { type: 'audio/wav' })
  // jsdom doesn't implement arrayBuffer(), so we mock it
  file.arrayBuffer = vi.fn(() => Promise.resolve(new ArrayBuffer(8)))
  return file
}

/** Let every already settled promise run its handlers. */
const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('AudioEngine playback', () => {
  let context: ReturnType<typeof createContext>
  let engine: AudioEngine
  let onEnded: ReturnType<typeof vi.fn>
  let onError: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    context = createContext('running')
    vi.stubGlobal(
      'AudioContext',
      vi.fn(() => context)
    )
    engine = new AudioEngine()
    onEnded = vi.fn()
    onError = vi.fn()
    engine.on('ended', onEnded)
    engine.on('error', onError)
    await engine.loadFile(createFile('song.wav'))
  })

  function sourceAt(index: number): MockSource {
    const result = context.createBufferSource.mock.results[index]
    if (!result) throw new Error(`Source ${index} was never created`)
    return result.value
  }

  function endedHandlerOf(source: MockSource): () => void {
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
    let resolve = () => {}
    let reject = (_error: Error) => {}
    context.resume.mockImplementationOnce(
      () =>
        new Promise<void>((resolvePromise, rejectPromise) => {
          resolve = resolvePromise
          reject = rejectPromise
        })
    )
    return {
      resolve: () => {
        context.state = 'running'
        resolve()
      },
      reject: () => reject(new Error('Not allowed')),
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
    const decoded: { duration: number } = { duration: 20 }
    let finishDecoding = () => {}
    context.decodeAudioData.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishDecoding = () => resolve(decoded)
        })
    )

    const loading = engine.loadFile(createFile('next.wav'))
    await flushPromises()
    engine.play()
    const states: boolean[] = []
    engine.on('statechange', (state) => states.push(state.isPlaying))
    finishDecoding()
    await loading

    expect(sourceAt(0).stop).toHaveBeenCalledTimes(1)
    expect(states[0]).toBe(false)
    expect(engine.isPlaying).toBe(false)
    expect(engine.duration).toBe(20)
    expect(engine.getCurrentTime()).toBe(0)
  })

  it('keeps playing when the next file cannot be decoded', async () => {
    let failDecoding = () => {}
    context.decodeAudioData.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          failDecoding = () => reject(new Error('EncodingError'))
        })
    )

    const loading = engine.loadFile(createFile('notes.txt'))
    await flushPromises()
    engine.play()
    failDecoding()
    await expect(loading).rejects.toThrow('EncodingError')

    expect(engine.isPlaying).toBe(true)
    expect(engine.fileName).toBe('song.wav')
  })

  describe('playForRecording', () => {
    it('connects the source to speakers, analysers and the recording destination', () => {
      const destination = createDestination()
      engine.playForRecording(destination)

      const splitter = context.createChannelSplitter.mock.results[0]?.value
      const [left, right] = context.createAnalyser.mock.results
      const source = sourceAt(0)
      expect(source.connect).toHaveBeenCalledWith(context.destination)
      expect(source.connect).toHaveBeenCalledWith(splitter)
      expect(source.connect).toHaveBeenCalledWith(destination)
      expect(splitter?.connect.mock.calls).toEqual([
        [left?.value, 0],
        [right?.value, 1],
      ])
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
      await flushPromises()

      expect(engine.isPlaying).toBe(false)
      expect(sourceAt(0).stop).toHaveBeenCalled()
      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError).toHaveBeenCalledWith(new Error('Not allowed'))
    })

    it('keeps playing when the resume succeeds', async () => {
      const held = holdResume()
      engine.play()

      held.resolve()
      await flushPromises()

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
        act: () => engine.loadFile(createFile('other.wav')),
        currentTime: 0,
        fileName: 'other.wav',
      },
    ]

    for (const settle of ['resolve', 'reject'] as const) {
      it.each(newerActions)(
        `a late ${settle} does not disturb $name`,
        async ({ act, currentTime, fileName }) => {
          const held = holdResume()
          engine.play()
          await act()
          const onStateChange = vi.fn()
          engine.on('statechange', onStateChange)

          held[settle]()
          await flushPromises()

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
      await flushPromises()

      expect(engine.isPlaying).toBe(true)
      expect(onError).not.toHaveBeenCalled()
    })
  })
})
