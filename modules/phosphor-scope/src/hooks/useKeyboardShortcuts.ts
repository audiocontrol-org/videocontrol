import { useEffect } from 'react'
import { useAudioStore, useScopeStore } from '@/stores'
import { createShortcutHandler } from './shortcutHandler'
import { useRecording } from './useRecording'

export function useKeyboardShortcuts() {
  const { isLoaded, togglePlayback } = useAudioStore()
  const { setMode } = useScopeStore()
  const { toggleRecording } = useRecording()

  useEffect(() => {
    const handleKeyDown = createShortcutHandler({
      isLoaded,
      togglePlayback,
      toggleRecording,
      setMode,
    })

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isLoaded, togglePlayback, toggleRecording, setMode])
}
