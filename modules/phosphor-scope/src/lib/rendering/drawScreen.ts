import type {
  AudioAnalysisData,
  VisualizationMode,
} from '@videocontrol/video-core'
import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import type { Layer } from '@/lib/canvas/layer'
import { sharePerPicture } from '@/lib/filmTime'
import type { ScopeParams } from '@/stores/scopeStore'
import { PHOSPHOR_COLORS } from './colors'
import { lissajous } from './lissajous'
import { createNoiseDrawer } from './noise'
import { spectrum } from './spectrum'
import { strokeBeam } from './strokeBeam'
import type { Trace } from './trace'
import { waveform } from './waveform'

const TRACES: Record<VisualizationMode, Trace> = {
  waveform,
  lissajous,
  spectrum,
}

type ScreenDrawer = (
  target: CanvasRenderingContext2D,
  size: number,
  analysisData: AudioAnalysisData | null,
  scope: ScopeParams
) => void

/** Fades the previous trace and adds the current one. */
function drawTrace(
  { ctx }: Layer,
  size: number,
  analysisData: AudioAnalysisData | null,
  scope: ScopeParams
): void {
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = `rgba(0, 0, 0, ${1 - sharePerPicture(scope.persistence)})`
  ctx.fillRect(0, 0, size, size)

  if (!analysisData) return

  ctx.globalCompositeOperation = 'lighter'

  const flicker = 1 - Math.random() * scope.flickerAmount
  const { style, getPoints } = TRACES[scope.mode]
  strokeBeam(
    ctx,
    getPoints(analysisData, size, scope),
    style,
    PHOSPHOR_COLORS[scope.color],
    Math.min(1, 0.9 * flicker),
    scope.beamWidth
  )
}

/** Draws the trace with bloom, scanlines and noise. */
function drawGlass(
  ctx: CanvasRenderingContext2D,
  trace: Layer,
  size: number,
  scope: ScopeParams,
  drawNoise: ReturnType<typeof createNoiseDrawer>
): void {
  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, size, size)

  if (scope.bloomRadius > 0) {
    ctx.filter = `blur(${scope.bloomRadius}px)`
    ctx.globalAlpha = scope.glowIntensity * 0.3
    ctx.drawImage(trace.canvas, 0, 0)
    ctx.filter = 'none'
    ctx.globalAlpha = 1
  }

  // Sharp trace over the bloom
  ctx.drawImage(trace.canvas, 0, 0)

  if (scope.scanlineAlpha > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${scope.scanlineAlpha})`
    for (let y = 0; y < size; y += 2) {
      ctx.fillRect(0, y, size, 1)
    }
  }

  if (scope.noiseAmount > 0) {
    drawNoise(ctx, size, scope.noiseAmount)
  }
}

/**
 * Returns a function that draws the scope's square screen. Each
 * drawer keeps its own fading trace.
 */
export function createScreenDrawer(): ScreenDrawer {
  const trace = createLayer()
  const drawNoise = createNoiseDrawer()

  return (target, size, analysisData, scope) => {
    resizeLayer(trace, size, size)
    drawTrace(trace, size, analysisData, scope)
    drawGlass(target, trace, size, scope, drawNoise)
  }
}
