export const SAMPLE_RATE = 48_000

const CHANNELS = 2
const BYTES_PER_SAMPLE = 2
const HEADER_BYTES = 44
const MAX_SAMPLE = 32_767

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
  const frames = Math.round(seconds * SAMPLE_RATE)
  const blockAlign = CHANNELS * BYTES_PER_SAMPLE
  const dataBytes = frames * blockAlign
  const wav = Buffer.alloc(HEADER_BYTES + dataBytes)

  wav.write('RIFF', 0, 'ascii')
  wav.writeUInt32LE(HEADER_BYTES - 8 + dataBytes, 4)
  wav.write('WAVE', 8, 'ascii')
  wav.write('fmt ', 12, 'ascii')
  wav.writeUInt32LE(16, 16) // Size of the format chunk
  wav.writeUInt16LE(1, 20) // PCM
  wav.writeUInt16LE(CHANNELS, 22)
  wav.writeUInt32LE(SAMPLE_RATE, 24)
  wav.writeUInt32LE(SAMPLE_RATE * blockAlign, 28)
  wav.writeUInt16LE(blockAlign, 32)
  wav.writeUInt16LE(BYTES_PER_SAMPLE * 8, 34)
  wav.write('data', 36, 'ascii')
  wav.writeUInt32LE(dataBytes, 40)

  const sample = (hz: number, frame: number) =>
    Math.round(
      Math.sin((2 * Math.PI * hz * frame) / SAMPLE_RATE) *
        amplitude *
        MAX_SAMPLE
    )
  for (let frame = 0; frame < frames; frame++) {
    const offset = HEADER_BYTES + frame * blockAlign
    wav.writeInt16LE(sample(leftHz, frame), offset)
    wav.writeInt16LE(sample(rightHz, frame), offset + BYTES_PER_SAMPLE)
  }

  return wav
}
