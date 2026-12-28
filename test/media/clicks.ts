import { decodeAudio } from './ffmpeg'
import { SAMPLE_RATE } from './wav'

/** Louder than anything else in the sounds of the tests. */
const CLICK_LEVEL = 0.4

/** When the sound gets loud after at least half a second without a click. */
export function clickTimes(file: string): number[] {
  const times: number[] = []
  decodeAudio(file).forEach((level, i) => {
    const time = i / SAMPLE_RATE
    const last = times.at(-1) ?? -1
    if (Math.abs(level) > CLICK_LEVEL && time - last > 0.5) times.push(time)
  })
  return times
}
