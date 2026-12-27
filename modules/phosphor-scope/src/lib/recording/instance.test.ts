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
    'Cannot create a 2D canvas context'
  )
  expect(useRecordingStore.getState().phase).toBe('idle')
})
