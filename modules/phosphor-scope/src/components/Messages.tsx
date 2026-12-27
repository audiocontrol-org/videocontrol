import { useAudioStore, useDisplayStore, useRecordingStore } from '@/stores'
import { useRecording } from '@/hooks/useRecording'

interface MessageStripProps {
  role: 'alert' | 'status'
  messages: string[]
  className: string
  dismissLabel: string
  onDismiss: () => void
}

function MessageStrip({
  role,
  messages,
  className,
  dismissLabel,
  onDismiss,
}: MessageStripProps) {
  if (messages.length === 0) return null

  return (
    <div
      className={`flex items-center gap-4 px-5 py-2 text-sm border-b ${className}`}
    >
      <div role={role} className="flex-1">
        {messages.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </div>
      <button
        onClick={onDismiss}
        aria-label={dismissLabel}
        className="px-2 leading-none opacity-70 hover:opacity-100"
      >
        ✕
      </button>
    </div>
  )
}

/** Errors and notices, laid over the display so that they do not resize it. */
export function Messages() {
  const { error: audioError, dismissError } = useAudioStore()
  const { notice, setError, setNotice } = useRecordingStore()
  const { error: recordingError } = useRecording()
  const { error: displayError, setError: setDisplayError } = useDisplayStore()

  return (
    <div className="absolute inset-x-0 top-full z-10">
      <MessageStrip
        role="alert"
        messages={[audioError, recordingError, displayError].filter(
          (message): message is string => message !== null
        )}
        className="text-red-300 bg-red-950 border-red-500"
        dismissLabel="Dismiss error"
        onDismiss={() => {
          dismissError()
          setError(null)
          setDisplayError(null)
        }}
      />
      <MessageStrip
        role="status"
        messages={notice === null ? [] : [notice]}
        className="text-gray-300 bg-crt-panel border-crt-border"
        dismissLabel="Dismiss notice"
        onDismiss={() => setNotice(null)}
      />
    </div>
  )
}
