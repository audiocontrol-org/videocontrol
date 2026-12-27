import { formatElapsedTime } from '@videocontrol/video-core'
import { Button } from '@/components/ui'
import { useRecordingStore, useAudioStore } from '@/stores'
import { useRecording } from '@/hooks/useRecording'
import type { RecordingPhase } from '@/lib/recording'

const TITLES: Record<RecordingPhase, string> = {
  idle: 'Start Recording (R)',
  starting: 'Cancel Recording (R)',
  recording: 'Stop Recording (R)',
  finalizing: 'Saving Recording',
}

const LABELS: Record<RecordingPhase, string> = {
  idle: 'Record',
  starting: 'Starting',
  recording: 'Stop',
  finalizing: 'Saving',
}

export function RecordButton() {
  const { isLoaded } = useAudioStore()
  const { elapsedTime } = useRecordingStore()
  const { phase, toggleRecording } = useRecording()

  return (
    <Button
      tone="record"
      active={phase === 'recording'}
      onClick={toggleRecording}
      disabled={!isLoaded || phase === 'finalizing'}
      className="flex items-center gap-2"
      title={TITLES[phase]}
    >
      <span
        className={`w-2 h-2 rounded-full bg-red-500 ${phase === 'recording' ? 'animate-pulse' : ''}`}
      />
      {phase === 'recording' && <span>{formatElapsedTime(elapsedTime)}</span>}
      <span>{LABELS[phase]}</span>
    </Button>
  )
}
