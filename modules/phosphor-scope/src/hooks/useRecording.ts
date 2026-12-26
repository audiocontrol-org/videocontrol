import { useRecordingStore } from '@/stores'
import { getRecordingController } from '@/lib/recording'

const toggleRecording = () => getRecordingController().toggle()

export function useRecording() {
  const phase = useRecordingStore((state) => state.phase)
  const error = useRecordingStore((state) => state.error)

  return { phase, error, toggleRecording }
}
