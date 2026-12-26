import { vi } from 'vitest'

const audioNode = () => ({ connect: vi.fn(), disconnect: vi.fn() })

/** Replaces the global AudioContext with one whose behavior tests control. */
export function stubAudioContext() {
  const context = {
    state: 'running',
    currentTime: 0,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createAnalyser: () => ({ ...audioNode(), frequencyBinCount: 1024 }),
    createChannelSplitter: audioNode,
    createBufferSource: () => ({
      ...audioNode(),
      start: vi.fn(),
      stop: vi.fn(),
    }),
    createMediaStreamDestination: () => ({ stream: {} }),
    decodeAudioData: vi.fn(() => Promise.resolve({ duration: 5 })),
  }
  vi.stubGlobal(
    'AudioContext',
    vi.fn(() => context)
  )
  return context
}
