import { beforeEach, describe, expect, it } from 'vitest'
import { stubMediaRecorder } from '../test'
import { chooseMimeType, fileTypeOf } from './fileType'

describe('the recorded file type', () => {
  let browser: ReturnType<typeof stubMediaRecorder>

  beforeEach(() => {
    browser = stubMediaRecorder()
  })

  it.each([
    ['H.264 in MP4 first', [], 'video/mp4;codecs=avc1.640028,mp4a.40.2'],
    ['VP9 without MP4', ['mp4'], 'video/webm;codecs=vp9,opus'],
    ['VP8 without both', ['mp4', 'vp9'], 'video/webm;codecs=vp8,opus'],
  ])('is %s', (_name, unsupported, expected) => {
    browser.MediaRecorder.isTypeSupported.mockImplementation(
      (type) => !unsupported.some((part) => type.includes(part))
    )
    expect(chooseMimeType()).toBe(expected)
  })

  it('is an error if the browser can record none of them', () => {
    browser.MediaRecorder.isTypeSupported.mockReturnValue(false)
    expect(chooseMimeType).toThrow('This browser cannot record video')
  })

  it('is read from the type that the browser reports', () => {
    expect(fileTypeOf('video/mp4;codecs=avc1.64002a,mp4a.40.2')).toBe('mp4')
    expect(fileTypeOf('video/webm')).toBe('webm')
    expect(() => fileTypeOf('video/x-matroska')).toThrow('video/x-matroska')
  })
})
