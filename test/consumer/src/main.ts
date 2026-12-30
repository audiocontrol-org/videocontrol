import { pictureCount } from '@videocontrol/animation'
import {
  AudioEngine,
  DEFAULT_VIDEO_FORMAT,
  FILM_FRAME_RATE,
  VideoRecorder,
  VIDEO_FORMATS,
  createEventEmitter,
  errorMessage,
  formatElapsedTime,
  get2dContext,
  toError,
  type RecordingFileType,
  type VideoFormat,
  type VideoFormatConfig,
} from '@videocontrol/video-core'
import { AudioEngine as SubpathAudioEngine } from '@videocontrol/video-core/audio'
import { VideoRecorder as SubpathVideoRecorder } from '@videocontrol/video-core/recording'
import { VIDEO_FORMATS as SUBPATH_VIDEO_FORMATS } from '@videocontrol/video-core/types'
import animation from '../animation/animation.ts'

// The root and subpath imports must name the same declarations
const engine: AudioEngine = new SubpathAudioEngine()
const subpathEngine: SubpathAudioEngine = new AudioEngine()
const recorder: VideoRecorder = new SubpathVideoRecorder()
const subpathRecorder: SubpathVideoRecorder = new VideoRecorder()

const formats: VideoFormat[] = [recorder.format, DEFAULT_VIDEO_FORMAT]
const [format] = formats
const rootConfig: VideoFormatConfig = VIDEO_FORMATS[format]
const subpathConfig: VideoFormatConfig = SUBPATH_VIDEO_FORMATS[format]
const durations: number[] = [engine.duration, subpathEngine.duration]
const recording: boolean = subpathRecorder.isRecording

// The listeners must get the type of their event's data
const stopRecorder: () => void = recorder.on(
  'complete',
  ({ blob, filename, fileType }) => {
    const type: RecordingFileType = fileType
    console.log(blob.size.toFixed(), filename.trim(), type)
  }
)
const events = createEventEmitter<{ count: number }>()
events.on('count', (count) => console.log(count.toFixed()))
events.emit('count', 1)
stopRecorder()

const error: Error = toError('no codec')
const messages: string[] = [errorMessage(error), formatElapsedTime(75.5)]
const ctx: CanvasRenderingContext2D = get2dContext(
  document.createElement('canvas'),
  'the consumer check'
)

document.body.textContent = JSON.stringify({
  rootConfig,
  subpathConfig,
  durations,
  formats,
  pictures: pictureCount(animation),
  pictureSeconds: 1 / FILM_FRAME_RATE,
  recording,
  messages,
  alpha: ctx.globalAlpha,
})
