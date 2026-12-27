import { useEffect } from 'react'
import { useAudioStore, useScopeStore } from '@/stores'
import { createShortcutHandler } from './shortcutHandler'
import { useRecording } from './useRecording'

export function useKeyboardShortcuts() {
  const { isLoaded, togglePlayback } = useAudioStore()
  const setParam = useScopeStore((state) => state.set)
  const { toggleRecording } = useRecording()

  useEffect(() => {
    const handleKeyDown = createShortcutHandler({
      isLoaded,
      togglePlayback,
      toggleRecording,
      setMode: (mode) => setParam('mode', mode),
    })

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isLoaded, togglePlayback, toggleRecording, setParam])
}
