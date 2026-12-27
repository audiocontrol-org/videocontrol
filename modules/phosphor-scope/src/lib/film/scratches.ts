import { ageDirt, dirtColor } from './dirt'
import type { Dirt } from './dirt'

export interface Scratch extends Dirt {
  x: number
  width: number
  wobble: number
}

/**
 * Create a new scratch at a random position.
 */
function createScratch(width: number): Scratch {
  return {
    x: Math.random() * width,
    width: 0.5 + Math.random() * 1.5,
    opacity: 0.3 + Math.random() * 0.7,
    life: 2 + Math.floor(Math.random() * 8),
    wobble: (Math.random() - 0.5) * 2,
    bright: Math.random() > 0.5,
  }
}

/**
 * Update and draw film scratches.
 * Returns updated scratches array.
 */
export function drawScratches(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scratches: Scratch[],
  intensity: number
): Scratch[] {
  // Age out old scratches
  const updated = ageDirt(scratches)

  // Occasionally add new scratches
  if (Math.random() < 0.08 * intensity) {
    updated.push(createScratch(width))
  }

  // Draw scratches as vertical lines
  updated.forEach((s) => {
    ctx.beginPath()
    ctx.strokeStyle = dirtColor(s, s.opacity * (s.life / 10))
    ctx.lineWidth = s.width

    // Slightly wobbly vertical line
    ctx.moveTo(s.x, 0)
    for (let y = 0; y < height; y += 20) {
      ctx.lineTo(s.x + Math.sin(y * 0.01) * s.wobble, y)
    }
    ctx.stroke()
  })

  return updated
}
