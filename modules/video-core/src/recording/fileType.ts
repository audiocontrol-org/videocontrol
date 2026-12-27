import type { RecordingFileType } from '../types'

/**
 * What to record, best first. Instagram accepts MP4 only. H.264 High level 4.0
 * allows 8192 blocks of 16x16 pixels per frame, and the largest format,
 * 1920x1080 or 1080x1920, has 8160.
 */
const MIME_TYPES = [
  'video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
]

/** Finds the best type that this browser can record. Throws if there is none. */
export function chooseMimeType(): string {
  const mimeType = MIME_TYPES.find((type) =>
    MediaRecorder.isTypeSupported(type)
  )
  if (mimeType === undefined) {
    throw new Error(
      `This browser cannot record video, because it supports none of ${MIME_TYPES.join(', ')}`
    )
  }
  return mimeType
}

/** The kind of file that a type belongs to, which is also its extension. */
export function fileTypeOf(mimeType: string): RecordingFileType {
  const container = mimeType.split(';')[0]
  if (container === 'video/mp4') return 'mp4'
  if (container === 'video/webm') return 'webm'
  throw new Error(`The browser records an unexpected type: "${mimeType}"`)
}
