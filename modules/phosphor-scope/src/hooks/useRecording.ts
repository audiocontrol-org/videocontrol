import { useRecordingStore } from '@/stores'
import { toggleRecording } from '@/lib/recording'

export function useRecording() {
  const phase = useRecordingStore((state) => state.phase)
  const error = useRecordingStore((state) => state.error)

  return { phase, error, toggleRecording }
}
