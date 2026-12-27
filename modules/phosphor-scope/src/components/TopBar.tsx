import { useRef } from 'react'
import { Button } from '@/components/ui'
import { useAudioStore } from '@/stores'
import { Messages } from './Messages'
import { RecordButton } from './RecordButton'

export function TopBar() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { isLoaded, isPlaying, fileName, loadFile, togglePlayback, stop } =
    useAudioStore()

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    // Otherwise choosing the same file again would not count as a change
    input.value = ''
    if (file) {
      await loadFile(file)
    }
  }

  return (
    <header className="relative flex items-center justify-between px-5 py-2.5 bg-crt-panel border-b border-crt-border flex-shrink-0">
      {/* Brand */}
      <div className="font-display text-sm font-bold uppercase tracking-[3px] text-gray-300">
        <span className="text-phosphor-green drop-shadow-[0_0_10px_theme(colors.phosphor.green)]">
          ◉
        </span>{' '}
        Phosphor
      </div>

      {/* File controls */}
      <div className="flex items-center gap-3">
        {/* Track name */}
        {fileName && (
          <span className="text-xs text-gray-500 max-w-[200px] truncate">
            {fileName}
          </span>
        )}

        {/* Transport controls */}
        <div className="flex gap-1">
          <Button
            size="icon"
            active={isPlaying}
            onClick={togglePlayback}
            disabled={!isLoaded}
            title="Play/Pause (Space)"
          >
            {isPlaying ? '❚❚' : '▶'}
          </Button>
          <Button size="icon" onClick={stop} disabled={!isLoaded} title="Stop">
            ■
          </Button>
        </div>

        {/* Record button */}
        <RecordButton />

        {/* File picker */}
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <Button onClick={() => fileInputRef.current?.click()}>
          Load Audio
        </Button>
      </div>

      <Messages />
    </header>
  )
}
