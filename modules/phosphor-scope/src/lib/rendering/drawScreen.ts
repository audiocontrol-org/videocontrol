import type { VisualizationMode } from '@videocontrol/video-core'
import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import type { Layer } from '@/lib/canvas/layer'
import { createNoiseDrawer } from '@/lib/canvas/noise'
import type { Sound } from '@/lib/picture/soundSampler'
import type { ScopeParams } from '@/stores/scopeStore'
import { PHOSPHOR_COLORS } from './colors'
import { lissajous } from './lissajous'
import { spectrum } from './spectrum'
import { strokeBeam } from './strokeBeam'
import type { Screen, Trace } from './trace'
import { waveform } from './waveform'

const TRACES: Record<VisualizationMode, Trace> = {
  waveform,
  lissajous,
  spectrum,
}

type ScreenDrawer = (
  target: CanvasRenderingContext2D,
  screen: Screen,
  sounds: Sound[],
  scope: ScopeParams
) => void

/** Levels of brightness either way at a noise amount of 1. */
const NOISE_LEVELS = 125
/** The beam and the bloom were tuned on a square screen of this size. */
const TUNED_SIZE = 600

/** Keeps the beam and the bloom as large relative to the screen. */
function lineScale({ width, height }: Screen): number {
  return Math.sqrt(width * height) / TUNED_SIZE
}

/** Adds a trace for each sound, and fades the ones before it. */
function drawTraces(
  { ctx }: Layer,
  screen: Screen,
  sounds: Sound[],
  scope: ScopeParams
): void {
  for (const { analysisData, ticks } of sounds) {
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = `rgba(0, 0, 0, ${1 - scope.persistence ** ticks})`
    ctx.fillRect(0, 0, screen.width, screen.height)
    if (!analysisData) continue

    // Adding the light up instead would turn a steady trace white
    ctx.globalCompositeOperation = 'lighten'

    const flicker = 1 - Math.random() * scope.flickerAmount
    const { style, getPoints } = TRACES[scope.mode]
    strokeBeam(
      ctx,
      getPoints(analysisData, screen, scope),
      style,
      PHOSPHOR_COLORS[scope.color],
      Math.min(1, 0.9 * flicker),
      scope.beamWidth * lineScale(screen)
    )
  }
}

/** Draws the traces with bloom, scanlines and noise. */
function drawGlass(
  ctx: CanvasRenderingContext2D,
  traces: Layer,
  screen: Screen,
  scope: ScopeParams,
  drawNoise: ReturnType<typeof createNoiseDrawer>
): void {
  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, screen.width, screen.height)

  // Light adds up. Drawn over the bloom, the black between the traces would
  // hide it.
  ctx.globalCompositeOperation = 'lighter'
  if (scope.bloomRadius > 0) {
    ctx.filter = `blur(${scope.bloomRadius * lineScale(screen)}px)`
    ctx.globalAlpha = Math.min(1, scope.glowIntensity * 0.3)
    ctx.drawImage(traces.canvas, 0, 0)
    ctx.filter = 'none'
    ctx.globalAlpha = 1
  }
  ctx.drawImage(traces.canvas, 0, 0)
  ctx.globalCompositeOperation = 'source-over'

  if (scope.scanlineAlpha > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${scope.scanlineAlpha})`
    for (let y = 0; y < screen.height; y += 2) {
      ctx.fillRect(0, y, screen.width, 1)
    }
  }

  if (scope.noiseAmount > 0) {
    drawNoise(ctx, screen, scope.noiseAmount * NOISE_LEVELS)
  }
}

/**
 * Returns a function that draws the scope's screen over the whole target.
 * Each drawer keeps its own fading traces.
 */
export function createScreenDrawer(): ScreenDrawer {
  const traces = createLayer()
  const drawNoise = createNoiseDrawer(1)

  return (target, screen, sounds, scope) => {
    resizeLayer(traces, screen.width, screen.height)
    drawTraces(traces, screen, sounds, scope)
    drawGlass(target, traces, screen, scope, drawNoise)
  }
}
