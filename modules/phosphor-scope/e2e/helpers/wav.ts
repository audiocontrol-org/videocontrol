import { encodeWav, SAMPLE_RATE } from '@/test/media/wav'

export interface ToneOptions {
  seconds: number
  leftHz: number
  rightHz: number
  /** 0 is silence, 1 is full scale. */
  amplitude: number
}

/** Makes a 48 kHz, 16-bit stereo WAV file with one sine tone per channel. */
export function makeWav({
  seconds,
  leftHz,
  rightHz,
  amplitude,
}: ToneOptions): Buffer {
  const hz = [leftHz, rightHz]
  return encodeWav(
    seconds,
    (frame, channel) =>
      Math.sin((2 * Math.PI * hz[channel] * frame) / SAMPLE_RATE) * amplitude
  )
}
