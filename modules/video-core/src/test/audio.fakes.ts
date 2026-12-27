import { vi } from 'vitest'

const audioNode = () => ({ connect: vi.fn(), disconnect: vi.fn() })

const createSource = () => {
  const source: {
    buffer: AudioBuffer | null
    onended: (() => void) | null
  } = { buffer: null, onended: null }
  return Object.assign(source, audioNode(), { start: vi.fn(), stop: vi.fn() })
}

const createContext = (state: AudioContextState) => ({
  state,
  currentTime: 0,
  destination: { name: 'speakers' },
  createAnalyser: vi.fn(() => ({
    ...audioNode(),
    frequencyBinCount: 1024,
    getByteTimeDomainData: vi.fn(),
    getByteFrequencyData: vi.fn(),
  })),
  createChannelSplitter: vi.fn(audioNode),
  createBufferSource: vi.fn(createSource),
  createMediaStreamDestination: vi.fn(() => ({ stream: {} })),
  decodeAudioData: vi.fn((_data: ArrayBuffer) =>
    Promise.resolve({ duration: 10 })
  ),
  resume: vi.fn(() => Promise.resolve()),
  close: vi.fn(),
})

export type FakeSource = ReturnType<typeof createSource>
export type FakeAudioContext = ReturnType<typeof createContext>

/** Replaces the global AudioContext with one whose behavior tests control. */
export function stubAudioContext(): FakeAudioContext {
  const context = createContext('running')
  vi.stubGlobal(
    'AudioContext',
    vi.fn(() => context)
  )
  return context
}

export function createAudioFile(name: string): File {
  const file = new File(['audio data'], name)
  // jsdom doesn't implement arrayBuffer()
  file.arrayBuffer = () => Promise.resolve(new ArrayBuffer(8))
  return file
}
