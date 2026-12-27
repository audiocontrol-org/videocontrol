import {
  createEventEmitter,
  formatElapsedTime,
  get2dContext,
  toError,
} from '../shared'
import { chooseMimeType, fileTypeOf } from './fileType'
import type {
  RecordingFileType,
  VideoFormat,
  VideoRecorderConfig,
  VideoRecorderState,
  VideoRecorderEventMap,
} from '../types'
import { DEFAULT_VIDEO_FORMAT, VIDEO_FORMATS } from '../types'

const DEFAULT_VIDEO_BITRATE = 8_000_000 // 8 Mbps

/**
 * How long a stopped recording goes on, because the browser is late in handing
 * the last changes of the canvas to the recorder. That takes up to 3 frames at
 * 60 Hz. A timer also works in a hidden tab, which gets no animation frames.
 */
const DELIVERY_MS = 100

/** A recording from start() until it completes, fails or is cancelled. */
interface RecordingSession {
  mediaRecorder: MediaRecorder
  releaseTracks: () => void
}

/**
 * VideoRecorder handles canvas capture and video export using MediaRecorder API.
 * Supports multiple aspect ratios and merges audio with video.
 *
 * The video gets one frame each time the recording canvas is drawn on, so the
 * drawing decides the frame rate.
 */
export class VideoRecorder {
  private session: RecordingSession | null = null
  private recordingCanvas: HTMLCanvasElement
  private recordingContext: CanvasRenderingContext2D

  private _isRecording = false
  private _format: VideoFormat = DEFAULT_VIDEO_FORMAT
  private _startTime = 0
  private timerInterval: ReturnType<typeof setInterval> | null = null

  private videoBitsPerSecond: number

  private readonly events = createEventEmitter<VideoRecorderEventMap>()
  readonly on = this.events.on
  readonly off = this.events.off

  constructor(config: VideoRecorderConfig = {}) {
    this.videoBitsPerSecond = config.videoBitsPerSecond ?? DEFAULT_VIDEO_BITRATE

    // Create offscreen canvas for compositing
    this.recordingCanvas = document.createElement('canvas')
    this.recordingContext = get2dContext(this.recordingCanvas, 'the recording')
  }

  /**
   * Set the recording format (aspect ratio).
   */
  setFormat(format: VideoFormat): void {
    if (this._isRecording) {
      throw new Error('Cannot change format while recording')
    }
    this._format = format
  }

  /**
   * Get the current format.
   */
  get format(): VideoFormat {
    return this._format
  }

  /**
   * Check if currently recording.
   */
  get isRecording(): boolean {
    return this._isRecording
  }

  /**
   * Check if a stopped recording is still waiting for its 'complete' or
   * 'error' event.
   */
  get isFinalizing(): boolean {
    return this.session !== null && !this._isRecording
  }

  /**
   * Get the recording canvas for compositing frames.
   * The visualizer should draw to this canvas during recording.
   */
  getRecordingCanvas(): HTMLCanvasElement {
    return this.recordingCanvas
  }

  /**
   * Get the recording canvas 2D context.
   */
  getRecordingContext(): CanvasRenderingContext2D {
    return this.recordingContext
  }

  /**
   * Get the dimensions for the current format.
   */
  getFormatDimensions(): { width: number; height: number } {
    const config = VIDEO_FORMATS[this._format]
    return { width: config.width, height: config.height }
  }

  /**
   * Start recording.
   * @param audioStream Optional audio stream to merge with video. The recorder
   * owns its tracks from this call on, and stops them even if it throws.
   * @param drawFirstFrame Draws on the recording canvas once it has the right
   * size and before anything is captured. Without it, the video can start with
   * an empty frame.
   */
  start(audioStream?: MediaStream, drawFirstFrame?: () => void): void {
    let session: RecordingSession | null = null
    let canvasStream: MediaStream | null = null
    let released = false
    const releaseTracks = () => {
      if (released) return
      released = true
      canvasStream?.getVideoTracks().forEach((track) => track.stop())
      audioStream?.getTracks().forEach((track) => track.stop())
    }

    if (this.session) {
      releaseTracks()
      throw new Error(
        this._isRecording
          ? 'Already recording'
          : 'The previous recording is still being finalized'
      )
    }

    try {
      this.requireBrowserSupport()
      const mimeType = chooseMimeType()
      const format = this._format
      const { width, height } = this.getFormatDimensions()
      this.recordingCanvas.width = width
      this.recordingCanvas.height = height
      drawFirstFrame?.()

      // Without a frame rate, each change of the canvas is captured once. With
      // one, the browser samples on a timer of its own. That misses changes,
      // even if they come at the same rate.
      canvasStream = this.recordingCanvas.captureStream()
      const combinedStream = audioStream
        ? new MediaStream([
            ...canvasStream.getVideoTracks(),
            ...audioStream.getAudioTracks(),
          ])
        : canvasStream

      const mediaRecorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: this.videoBitsPerSecond,
      })
      const fileType = fileTypeOf(mediaRecorder.mimeType)
      const chunks: Blob[] = []
      session = { mediaRecorder, releaseTracks }

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data)
        }
      }

      // MediaRecorder also fires 'stop' after an error or a cancellation, when
      // this session is already closed
      mediaRecorder.onstop = () => {
        if (this.session !== session) return
        this.closeSession()

        if (chunks.length === 0) {
          this.events.emit('error', new Error('Recording produced no data'))
          return
        }
        this.events.emit('complete', {
          // The browser may have chosen another level than it was asked for
          blob: new Blob(chunks, { type: mediaRecorder.mimeType }),
          filename: this.generateFilename(format, fileType),
          fileType,
        })
      }

      mediaRecorder.onerror = (event) => {
        if (this.session !== session) return
        this.closeSession()
        this.events.emit(
          'error',
          new Error(`MediaRecorder error: ${event.type}`)
        )
      }

      mediaRecorder.start()
      this.session = session
      this._isRecording = true
      this._startTime = Date.now()

      this.startTimer()
      this.events.emit('start', { format, fileType })
    } catch (error) {
      // A 'start' listener may have replaced this session before throwing
      if (session !== null && this.session === session) {
        this.closeSession()
      }
      releaseTracks()
      const err = toError(error)
      this.events.emit('error', err)
      throw err
    }
  }

  /**
   * Stop recording and trigger export.
   */
  stop(): void {
    if (!this._isRecording || !this.session) {
      return
    }

    this._isRecording = false
    this.stopTimer()

    const { mediaRecorder } = this.session
    setTimeout(() => {
      if (mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop()
      }
    }, DELIVERY_MS)
    this.events.emit('stop', undefined)
  }

  /**
   * Discard the current recording, including one that is being finalized.
   * No 'complete' event follows.
   */
  cancel(): void {
    this.closeSession()
  }

  private closeSession(): void {
    if (!this.session) return

    const { mediaRecorder, releaseTracks } = this.session
    this.session = null
    this._isRecording = false
    this.stopTimer()

    if (mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop()
    }
    releaseTracks()
  }

  /**
   * Get current recorder state.
   */
  getState(): VideoRecorderState {
    return {
      isRecording: this._isRecording,
      format: this._format,
      elapsedTime: this.getElapsedTime(),
    }
  }

  /**
   * Get elapsed recording time in seconds.
   */
  getElapsedTime(): number {
    if (!this._isRecording) {
      return 0
    }
    return Math.floor((Date.now() - this._startTime) / 1000)
  }

  /**
   * Get elapsed time formatted as MM:SS.
   */
  getElapsedTimeFormatted(): string {
    return formatElapsedTime(this.getElapsedTime())
  }

  private requireBrowserSupport(): void {
    const missing = [
      !('captureStream' in this.recordingCanvas) && 'canvas.captureStream',
      typeof MediaRecorder === 'undefined' && 'MediaRecorder',
    ].filter(Boolean)
    if (missing.length === 0) return
    throw new Error(
      `This browser cannot record video, because it has no ${missing.join(' and no ')}`
    )
  }

  private generateFilename(
    format: VideoFormat,
    fileType: RecordingFileType
  ): string {
    const timestamp = Date.now()
    return `phosphor-${format}-${timestamp}.${fileType}`
  }

  private startTimer(): void {
    this.timerInterval = setInterval(() => {
      this.events.emit('timeupdate', { elapsedTime: this.getElapsedTime() })
    }, 500)
  }

  private stopTimer(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval)
      this.timerInterval = null
    }
  }

  /**
   * Download a blob as a file.
   */
  static downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  /**
   * Clean up resources.
   */
  dispose(): void {
    this.cancel()
    this.events.clear()
  }
}
