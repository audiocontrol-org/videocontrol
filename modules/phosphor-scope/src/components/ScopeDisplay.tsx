import { useCallback, useRef, useState } from 'react'
import { VIDEO_FORMATS } from '@videocontrol/video-core'
import { useAnimationFrame } from '@/hooks'
import { createPictureDrawer } from '@/lib/picture/drawPicture'
import { getRecordedPicture } from '@/lib/recording'
import {
  useAudioStore,
  useFilmStore,
  useRecordingStore,
  useScopeStore,
} from '@/stores'

/**
 * Shows the picture exactly as it is recorded, in the chosen video format. While
 * recording it shows the recorder's own frames, so nothing is drawn twice.
 */
export function ScopeDisplay() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const timestampRef = useRef(0)
  const [drawPicture] = useState(createPictureDrawer)
  const { engine, isLoaded, isPlaying } = useAudioStore()

  const animate = useCallback(
    (deltaTime: number) => {
      timestampRef.current += deltaTime
      const ctx = canvasRef.current?.getContext('2d')
      if (!ctx) return

      const recorded = getRecordedPicture()
      const { width, height } =
        recorded ?? VIDEO_FORMATS[useRecordingStore.getState().format]
      if (ctx.canvas.width !== width || ctx.canvas.height !== height) {
        ctx.canvas.width = width
        ctx.canvas.height = height
      }

      if (recorded) {
        ctx.drawImage(recorded, 0, 0)
        return
      }
      drawPicture(
        ctx,
        timestampRef.current,
        isPlaying ? engine.getAnalysisData() : null,
        useScopeStore.getState(),
        useFilmStore.getState()
      )
    },
    [drawPicture, engine, isPlaying]
  )

  useAnimationFrame(animate)

  return (
    <div className="flex-1 flex items-center justify-center bg-black relative overflow-hidden">
      {!isLoaded ? (
        <div className="text-center">
          <div className="text-6xl opacity-20 mb-4">📻</div>
          <p className="font-mono text-sm text-gray-600">
            Drag and drop an audio file here
          </p>
          <p className="mt-2 font-mono text-xs text-gray-700">
            Supports MP3, WAV, FLAC
          </p>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          data-testid="picture"
          className="absolute inset-0 w-full h-full object-contain"
        />
      )}
    </div>
  )
}
