/** The sound of the animation: a quiet melody, and a click at known times. */
import animation, { CLICKS } from '@/animation'

/** When each note starts, in seconds, and its pitch. */
const NOTES: readonly (readonly [start: number, hz: number])[] = [
  [0, 146.83],
  [0.8, 293.66],
  [1.5, 349.23],
  [1.8, 392],
  [2.3, 440],
  [2.8, 349.23],
  [3.4, 174.61],
  [4.3, 392],
  [4.6, 440],
  [5, 523.25],
  [5.4, 440],
  [5.9, 587.33],
  [6.4, 440],
  [6.6, 220],
]

const wave = (hz: number, seconds: number) =>
  Math.sin(2 * Math.PI * hz * seconds)

/** A soft plucked string. */
function note(hz: number, age: number): number {
  if (age < 0) return 0
  const attack = Math.min(1, age / 0.012)
  const body = wave(hz, age) + 0.35 * wave(2 * hz, age) * Math.exp(-3 * age)
  return 0.1 * attack * Math.exp(-1.7 * age) * body
}

/** A short knock on wood, louder than all of the melody. */
const click = (age: number): number =>
  age < 0
    ? 0
    : 0.6 * Math.exp(-age / 0.012) * Math.cos(2 * Math.PI * 1250 * age)

/** The level at a time, the same on both channels. */
export function soundAt(time: number): number {
  const melody = NOTES.reduce(
    (sum, [start, hz]) => sum + note(hz, time - start),
    0
  )
  const clicks = CLICKS.reduce((sum, at) => sum + click(time - at), 0)
  const end = Math.min(1, (animation.seconds - time) / 0.8)
  return (melody + clicks) * end
}
