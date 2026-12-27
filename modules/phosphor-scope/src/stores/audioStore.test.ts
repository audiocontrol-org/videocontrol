import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createAudioFile,
  deferred,
  settle,
  stubAudioContext,
} from '@videocontrol/video-core/test'
import type { FakeAudioContext } from '@videocontrol/video-core/test'

describe('audioStore errors', () => {
  let context: FakeAudioContext
  let useAudioStore: typeof import('./audioStore').useAudioStore
  let useRecordingStore: typeof import('./recordingStore').useRecordingStore

  beforeEach(async () => {
    context = stubAudioContext()
    vi.resetModules()
    ;({ useAudioStore } = await import('./audioStore'))
    ;({ useRecordingStore } = await import('./recordingStore'))
  })

  const load = (name: string) =>
    useAudioStore.getState().loadFile(createAudioFile(name))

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

  it('keeps errors that are newer than the load that succeeds', async () => {
    const recording = useRecordingStore.getState()
    recording.setError('Recording failed')
    recording.setNotice('Saved, but not checked')
    const decoding = deferred<{ duration: number }>()
    context.decodeAudioData
      .mockReturnValueOnce(decoding.promise)
      .mockRejectedValueOnce(new Error('EncodingError'))

    const loading = load('tone.wav')
    await settle()
    // The same text again is still a newer error
    recording.setError('Recording failed')
    await load('notes.txt')
    decoding.resolve({ duration: 5 })
    await loading

    expect(useRecordingStore.getState().error).toBe('Recording failed')
    expect(useRecordingStore.getState().notice).toBeNull()
    expect(useAudioStore.getState().error).toBe(
      'Could not read notes.txt as audio'
    )
  })

  it('dismisses an error', async () => {
    context.decodeAudioData.mockRejectedValue(new Error('EncodingError'))
    await load('notes.txt')

    useAudioStore.getState().dismissError()

    expect(useAudioStore.getState().error).toBeNull()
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

describe('recordingStore messages', () => {
  it('keeps messages until a recording has started', async () => {
    const { useRecordingStore } = await import('./recordingStore')
    const { setError, setNotice, setPhase } = useRecordingStore.getState()

    setError('Recording failed')
    setNotice('Saved, but not checked')
    setPhase('starting')
    expect(useRecordingStore.getState().error).toBe('Recording failed')

    setPhase('recording')
    expect(useRecordingStore.getState().error).toBeNull()
    expect(useRecordingStore.getState().notice).toBeNull()
  })
})
