import type {
  VideoFormat,
  VideoRecorderConfig,
  VideoRecorderState,
  VideoRecorderEventType,
  VideoRecorderEventMap,
} from '../types'
import { VIDEO_FORMATS } from '../types'

type EventCallback<T extends VideoRecorderEventType> = (
  data: VideoRecorderEventMap[T]
) => void

const DEFAULT_FRAME_RATE = 24 // Film cadence
const DEFAULT_VIDEO_BITRATE = 8_000_000 // 8 Mbps

/** A recording from start() until it completes, fails or is cancelled. */
interface RecordingSession {
  mediaRecorder: MediaRecorder
  releaseTracks: () => void
}

/**
 * VideoRecorder handles canvas capture and video export using MediaRecorder API.
 * Supports multiple aspect ratios and merges audio with video.
 */
export class VideoRecorder {
  private session: RecordingSession | null = null
  private recordingCanvas: HTMLCanvasElement
  private recordingContext: CanvasRenderingContext2D

  private _isRecording = false
  private _format: VideoFormat = 'youtube'
  private _startTime = 0
  private timerInterval: ReturnType<typeof setInterval> | null = null

  private frameRate: number
  private videoBitsPerSecond: number

  private listeners: Map<
    VideoRecorderEventType,
    Set<EventCallback<VideoRecorderEventType>>
  > = new Map()

  constructor(config: VideoRecorderConfig = {}) {
    this.frameRate = config.frameRate ?? DEFAULT_FRAME_RATE
    this.videoBitsPerSecond = config.videoBitsPerSecond ?? DEFAULT_VIDEO_BITRATE

    // Create offscreen canvas for compositing
    this.recordingCanvas = document.createElement('canvas')
    const ctx = this.recordingCanvas.getContext('2d')
    if (!ctx) {
      throw new Error('Failed to create 2D context for recording canvas')
    }
    this.recordingContext = ctx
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
   */
  start(audioStream?: MediaStream): void {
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
      const format = this._format
      const { width, height } = this.getFormatDimensions()
      this.recordingCanvas.width = width
      this.recordingCanvas.height = height

      canvasStream = this.recordingCanvas.captureStream(this.frameRate)
      const combinedStream = audioStream
        ? new MediaStream([
            ...canvasStream.getVideoTracks(),
            ...audioStream.getAudioTracks(),
          ])
        : canvasStream

      const mimeType = this.detectBestCodec()
      const mediaRecorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: this.videoBitsPerSecond,
      })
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
          this.emit('error', new Error('Recording produced no data'))
          return
        }
        this.emit('complete', {
          blob: new Blob(chunks, { type: mimeType }),
          filename: this.generateFilename(format),
        })
      }

      mediaRecorder.onerror = (event) => {
        if (this.session !== session) return
        this.closeSession()
        this.emit('error', new Error(`MediaRecorder error: ${event.type}`))
      }

      mediaRecorder.start()
      this.session = session
      this._isRecording = true
      this._startTime = Date.now()

      this.startTimer()
      this.emit('start', { format })
    } catch (error) {
      // A 'start' listener may have replaced this session before throwing
      if (session !== null && this.session === session) {
        this.closeSession()
      }
      releaseTracks()
      const err =
        error instanceof Error ? error : new Error('Failed to start recording')
      this.emit('error', err)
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
    if (mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop()
    }
    this.emit('stop', undefined)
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
    const elapsed = this.getElapsedTime()
    const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0')
    const seconds = String(elapsed % 60).padStart(2, '0')
    return `${minutes}:${seconds}`
  }

  private detectBestCodec(): string {
    // Try VP9 first (better quality), then VP8, then default
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
      return 'video/webm;codecs=vp9,opus'
    }
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
      return 'video/webm;codecs=vp8,opus'
    }
    return 'video/webm'
  }

  private generateFilename(format: VideoFormat): string {
    const timestamp = Date.now()
    return `phosphor-${format}-${timestamp}.webm`
  }

  private startTimer(): void {
    this.timerInterval = setInterval(() => {
      this.emit('timeupdate', { elapsedTime: this.getElapsedTime() })
    }, 500)
  }

  private stopTimer(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval)
      this.timerInterval = null
    }
  }

  // Event emitter methods

  on<T extends VideoRecorderEventType>(
    event: T,
    callback: EventCallback<T>
  ): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    this.listeners.get(event)!.add(callback as EventCallback<VideoRecorderEventType>)

    return () => this.off(event, callback)
  }

  off<T extends VideoRecorderEventType>(
    event: T,
    callback: EventCallback<T>
  ): void {
    this.listeners
      .get(event)
      ?.delete(callback as EventCallback<VideoRecorderEventType>)
  }

  private emit<T extends VideoRecorderEventType>(
    event: T,
    data: VideoRecorderEventMap[T]
  ): void {
    this.listeners.get(event)?.forEach((callback) => {
      callback(data)
    })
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
    this.listeners.clear()
  }
}
