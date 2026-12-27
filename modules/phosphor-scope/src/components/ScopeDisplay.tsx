import { useCallback, useRef, useState } from 'react'
import { get2dContext } from '@videocontrol/video-core'
import { useAnimationFrame } from '@/hooks'
import { createErrorReporter } from '@/lib/errorReporter'
import { drawPictureFrame } from '@/lib/recording'
import { useAudioStore, useDisplayStore } from '@/stores'

/** Shows the picture exactly as it is recorded, in the chosen video format. */
export function ScopeDisplay() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { isLoaded } = useAudioStore()
  const { setError } = useDisplayStore()
  const [reportErrors] = useState(() =>
    createErrorReporter((error) =>
      setError(error && `Could not draw the picture: ${error}`)
    )
  )

  const animate = useCallback(
    (timestamp: number) => {
      const canvas = canvasRef.current
      // There is no canvas until audio is loaded
      if (!canvas) return
      reportErrors(() =>
        drawPictureFrame(get2dContext(canvas, 'the page'), timestamp)
      )
    },
    [reportErrors]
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
