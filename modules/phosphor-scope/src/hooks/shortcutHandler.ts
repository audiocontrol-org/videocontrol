import type { VisualizationMode } from '@videocontrol/video-core'

const MODE_KEYS: Record<string, VisualizationMode> = {
  '1': 'waveform',
  '2': 'lissajous',
  '3': 'spectrum',
}

export interface ShortcutActions {
  isLoaded: boolean
  togglePlayback: () => void
  toggleRecording: () => void
  setMode: (mode: VisualizationMode) => void
}

type ShortcutEvent = Pick<
  KeyboardEvent,
  | 'target'
  | 'code'
  | 'key'
  | 'repeat'
  | 'metaKey'
  | 'ctrlKey'
  | 'altKey'
  | 'preventDefault'
>

export function createShortcutHandler({
  isLoaded,
  togglePlayback,
  toggleRecording,
  setMode,
}: ShortcutActions): (e: ShortcutEvent) => void {
  return (e) => {
    // Leave combinations such as Cmd+R to the browser
    if (e.metaKey || e.ctrlKey || e.altKey) return

    // Ignore if user is typing in an input
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return
    }

    // Space: play/pause, once per press
    if (e.code === 'Space') {
      e.preventDefault()
      if (e.repeat) return
      if (isLoaded) {
        togglePlayback()
      }
      return
    }

    // R: toggle recording, once per press
    if (e.key.toLowerCase() === 'r') {
      if (e.repeat) return
      e.preventDefault()
      if (isLoaded) {
        toggleRecording()
      }
      return
    }

    // 1/2/3: switch visualization mode
    const mode = MODE_KEYS[e.key]
    if (mode) {
      e.preventDefault()
      setMode(mode)
    }
  }
}
