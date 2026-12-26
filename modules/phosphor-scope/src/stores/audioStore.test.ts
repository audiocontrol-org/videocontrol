import { beforeEach, describe, expect, it, vi } from 'vitest'

const audioParts = () => ({ connect: vi.fn(), disconnect: vi.fn() })

function stubAudioContext() {
  const context = {
    state: 'running',
    currentTime: 0,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createAnalyser: () => ({ ...audioParts(), frequencyBinCount: 1024 }),
    createChannelSplitter: audioParts,
    createBufferSource: () => ({
      ...audioParts(),
      start: vi.fn(),
      stop: vi.fn(),
    }),
    decodeAudioData: vi.fn(() => Promise.resolve({ duration: 5 })),
  }
  vi.stubGlobal(
    'AudioContext',
    vi.fn(() => context)
  )
  return context
}

/** Lets every pending promise callback run. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('audioStore errors', () => {
  let context: ReturnType<typeof stubAudioContext>
  let useAudioStore: typeof import('./audioStore').useAudioStore
  let useRecordingStore: typeof import('./recordingStore').useRecordingStore

  beforeEach(async () => {
    context = stubAudioContext()
    vi.resetModules()
    ;({ useAudioStore } = await import('./audioStore'))
    ;({ useRecordingStore } = await import('./recordingStore'))
  })

  const load = (name: string) =>
    useAudioStore.getState().loadFile(new File(['data'], name))

  it('names a file that cannot be decoded, without rejecting', async () => {
    context.decodeAudioData.mockRejectedValue(new Error('EncodingError'))

    await load('notes.txt')

    expect(useAudioStore.getState().error).toBe(
      'Could not read notes.txt as audio'
    )
  })

  it('clears audio and recording errors after a successful load', async () => {
    context.decodeAudioData.mockRejectedValueOnce(new Error('EncodingError'))
    await load('notes.txt')
    useRecordingStore.getState().setError('Recording failed')

    await load('tone.wav')

    expect(useAudioStore.getState().error).toBeNull()
    expect(useRecordingStore.getState().error).toBeNull()
  })

  it('shows refused playback until playback starts', async () => {
    await load('tone.wav')
    context.state = 'suspended'
    useAudioStore.getState().play()
    await settle()

    expect(useAudioStore.getState().error).toContain('suspended')
    expect(useAudioStore.getState().isPlaying).toBe(false)

    context.state = 'running'
    useAudioStore.getState().play()
    await settle()

    expect(useAudioStore.getState().error).toBeNull()
  })
})

describe('recordingStore errors', () => {
  it('keeps an error until a recording has started', async () => {
    const { useRecordingStore } = await import('./recordingStore')
    const { setError, setPhase } = useRecordingStore.getState()

    setError('Recording failed')
    setPhase('starting')
    expect(useRecordingStore.getState().error).toBe('Recording failed')

    setPhase('recording')
    expect(useRecordingStore.getState().error).toBeNull()
  })
})
