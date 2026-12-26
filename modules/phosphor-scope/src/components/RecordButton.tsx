import { useRecordingStore, useAudioStore } from '@/stores'
import { useRecording } from '@/hooks/useRecording'
import type { RecordingPhase } from '@/lib/recording'

const TITLES: Record<RecordingPhase, string> = {
  idle: 'Start Recording (R)',
  starting: 'Cancel Recording (R)',
  recording: 'Stop Recording (R)',
  finalizing: 'Saving Recording',
}

export function RecordButton() {
  const { isLoaded } = useAudioStore()
  const { elapsedTime } = useRecordingStore()
  const { phase, toggleRecording } = useRecording()

  const formatTime = (seconds: number) => {
    const m = String(Math.floor(seconds / 60)).padStart(2, '0')
    const s = String(seconds % 60).padStart(2, '0')
    return `${m}:${s}`
  }

  return (
    <button
      onClick={toggleRecording}
      disabled={!isLoaded || phase === 'finalizing'}
      className={`
        px-4 py-1.5 text-xs font-medium uppercase tracking-wide
        border transition-all flex items-center gap-2
        ${
          phase === 'recording'
            ? 'border-red-500 text-red-500 bg-red-500/10'
            : 'border-crt-border text-gray-500 hover:border-red-500 hover:text-red-500'
        }
        disabled:opacity-30 disabled:cursor-not-allowed
      `}
      title={TITLES[phase]}
    >
      {phase === 'recording' ? (
        <>
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span>{formatTime(elapsedTime)}</span>
          <span>Stop</span>
        </>
      ) : (
        <>
          <span className="w-2 h-2 rounded-full bg-red-500" />
          <span>
            {phase === 'starting'
              ? 'Starting'
              : phase === 'finalizing'
                ? 'Saving'
                : 'Record'}
          </span>
        </>
      )}
    </button>
  )
}
