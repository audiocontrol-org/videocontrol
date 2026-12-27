import {
  AudioEngine,
  VideoRecorder,
  VIDEO_FORMATS,
  type VideoFormat,
  type VideoFormatConfig,
} from '@videocontrol/video-core'
import { AudioEngine as SubpathAudioEngine } from '@videocontrol/video-core/audio'
import { VideoRecorder as SubpathVideoRecorder } from '@videocontrol/video-core/recording'
import { VIDEO_FORMATS as SUBPATH_VIDEO_FORMATS } from '@videocontrol/video-core/types'

// The root and subpath imports must name the same declarations
const engine: AudioEngine = new SubpathAudioEngine()
const subpathEngine: SubpathAudioEngine = new AudioEngine()
const recorder: VideoRecorder = new SubpathVideoRecorder()
const subpathRecorder: SubpathVideoRecorder = new VideoRecorder()

const format: VideoFormat = recorder.format
const rootConfig: VideoFormatConfig = VIDEO_FORMATS[format]
const subpathConfig: VideoFormatConfig = SUBPATH_VIDEO_FORMATS[format]
const durations: number[] = [engine.duration, subpathEngine.duration]
const recording: boolean = subpathRecorder.isRecording

document.body.textContent = JSON.stringify({
  rootConfig,
  subpathConfig,
  durations,
  recording,
})
