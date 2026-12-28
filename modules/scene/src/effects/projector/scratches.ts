import { TICKS_PER_PICTURE } from '../../filmTime'
import { seededRandom, type Random } from '../../random'
import { dirtColor, picturesOf, type Dirt } from './dirt'
import { STREAM } from './streams'

export interface Scratch extends Dirt {
  /** In shares of the width. */
  x: number
  width: number
  wobble: number
  /** How much longer it stays, in ticks. */
  life: number
}

/** How many appear on average, at an intensity of 1. */
const SCRATCHES_PER_TICK = 0.08
/** In ticks. */
const SHORTEST_LIFE = 2
const LIVES = 8
/** A scratch that is older than this many pictures is gone. */
const OLDEST = picturesOf(SHORTEST_LIFE + LIVES - 1) - 1

function newScratch(random: Random): Scratch {
  return {
    x: random(),
    width: 0.5 + random() * 1.5,
    opacity: 0.3 + random() * 0.7,
    life: SHORTEST_LIFE + Math.floor(random() * LIVES),
    wobble: (random() - 0.5) * 2,
    bright: random() > 0.5,
  }
}

/**
 * The scratches on one picture. Each picture may start one, with the chance
 * that applies now, so only the last few pictures need to be asked.
 */
export function scratchesAt(
  seed: number,
  frame: number,
  intensity: number
): Scratch[] {
  const chance = SCRATCHES_PER_TICK * TICKS_PER_PICTURE * intensity
  const scratches: Scratch[] = []
  for (let age = Math.min(OLDEST, frame); age >= 0; age--) {
    const random = seededRandom(seed, STREAM.scratch, frame - age)
    if (random() >= chance) continue
    const scratch = newScratch(random)
    if (age >= picturesOf(scratch.life)) continue
    scratches.push({ ...scratch, life: scratch.life - age * TICKS_PER_PICTURE })
  }
  return scratches
}

/** Draws scratches as vertical lines. */
export function drawScratches(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scratches: Scratch[]
): void {
  for (const scratch of scratches) {
    const x = scratch.x * width
    ctx.beginPath()
    ctx.strokeStyle = dirtColor(scratch, scratch.opacity * (scratch.life / 10))
    ctx.lineWidth = scratch.width

    // Slightly wobbly vertical line
    ctx.moveTo(x, 0)
    for (let y = 0; y < height; y += 20) {
      ctx.lineTo(x + Math.sin(y * 0.01) * scratch.wobble, y)
    }
    ctx.stroke()
  }
}
