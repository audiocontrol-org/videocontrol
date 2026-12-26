import { afterEach, expect, it, vi } from 'vitest'
import { useRecordingStore } from '@/stores'
import { toggleRecording } from './instance'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('shows an error if recording cannot be set up', () => {
  vi.stubGlobal('document', {
    createElement: () => ({ getContext: () => null }),
  })

  toggleRecording()

  expect(useRecordingStore.getState().error).toContain(
    'Failed to create 2D context'
  )
  expect(useRecordingStore.getState().phase).toBe('idle')
})
