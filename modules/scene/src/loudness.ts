import { aboveZero, finite } from './check'

/** How much of the sound around a time counts, in seconds. */
const WINDOW = 0.1

/**
 * How loud a sound is at any time, from 0 to 1: the root of the mean square of
 * its samples in the 0.1 s around the time. Outside the sound it is 0.
 */
export function createLoudness(
  channels: readonly Float32Array[],
  sampleRate: number
): (time: number) => number {
  if (channels.length === 0) throw new Error('The sound has no channels')
  aboveZero(sampleRate, 'sample rate')
  const { length } = channels[0]

  return (time) => {
    finite(time, 'time')
    const from = Math.max(0, Math.round((time - WINDOW / 2) * sampleRate))
    const to = Math.min(length, Math.round((time + WINDOW / 2) * sampleRate))
    if (from >= to) return 0
    let sum = 0
    for (const samples of channels) {
      for (let i = from; i < to; i++) sum += samples[i] ** 2
    }
    return Math.min(1, Math.sqrt(sum / (channels.length * (to - from))))
  }
}
