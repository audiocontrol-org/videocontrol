// Like ffmpeg.ts, this file may import only what Node provides.

export const SAMPLE_RATE = 48_000

const CHANNELS = 2
const BYTES_PER_SAMPLE = 2
const HEADER_BYTES = 44
const MAX_SAMPLE = 32_767

/** The level of a sample, from -1 to 1. Channel 0 is left and 1 is right. */
export type SampleAt = (frame: number, channel: number) => number

/** Writes a 48 kHz, 16-bit stereo WAV file. */
export function encodeWav(seconds: number, sampleAt: SampleAt): Buffer {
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

  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < CHANNELS; channel++) {
      // A level above 1 does not fit, and writeInt16LE throws
      wav.writeInt16LE(
        Math.round(sampleAt(frame, channel) * MAX_SAMPLE),
        HEADER_BYTES + frame * blockAlign + channel * BYTES_PER_SAMPLE
      )
    }
  }

  return wav
}
