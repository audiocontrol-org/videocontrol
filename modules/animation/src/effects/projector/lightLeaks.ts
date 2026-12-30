/**
 * Draws a warm glow that drifts over the picture. It comes and goes, and most
 * of the time there is none.
 */
export function drawLightLeak(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timestamp: number,
  intensity: number
): void {
  const t = timestamp * 0.001
  const cycle = Math.sin(t * 0.3) * Math.sin(t * 0.7)
  const strength = Math.max(0, cycle) * intensity
  if (strength <= 0.05) return

  const x = width * (0.5 + Math.sin(t * 0.4) * 0.4)
  const y = height * (0.3 + Math.sin(t * 0.6) * 0.2)
  const green = Math.floor(120 + Math.sin(t * 0.5) * 40)

  const glow = ctx.createRadialGradient(x, y, 0, x, y, width * 0.5)
  glow.addColorStop(0, `rgba(255,${green},30,${strength * 0.6})`)
  glow.addColorStop(1, 'transparent')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)
}
