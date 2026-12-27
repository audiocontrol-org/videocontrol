import type { AudioEngine, VideoRecorder } from '@videocontrol/video-core'
import { createPictureDrawer } from '@/lib/picture/drawPicture'
import { useFilmStore, useScopeStore } from '@/stores'

type AnalysisSource = Pick<AudioEngine, 'getAnalysisData'>
type FrameTarget = Pick<VideoRecorder, 'getRecordingContext'>

/**
 * Returns a function that draws one video frame to the recording canvas. Make
 * one per recording, so that nothing is left over from the last one.
 */
export function createFrameDrawer(
  engine: AnalysisSource,
  recorder: FrameTarget
): (timestamp: number) => void {
  const drawPicture = createPictureDrawer()

  // The settings are read on every frame, so that changes reach the video
  return (timestamp) =>
    drawPicture(
      recorder.getRecordingContext(),
      timestamp,
      engine.getAnalysisData(),
      useScopeStore.getState(),
      useFilmStore.getState()
    )
}
