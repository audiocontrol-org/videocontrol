import type { AudioAnalysisData } from '@videocontrol/video-core'
import { createLayer, resizeLayer } from '@/lib/canvas/layer'
import type { Layer } from '@/lib/canvas/layer'
import type { ScopeParams } from '@/stores/scopeStore'
import { PHOSPHOR_COLORS } from './colors'
import { drawLissajous } from './lissajous'
import { drawSpectrum } from './spectrum'
import { drawWaveform } from './waveform'

export type ScreenDrawer = (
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
  ctx.fillStyle = `rgba(0, 0, 0, ${1 - scope.persistence})`
  ctx.fillRect(0, 0, size, size)

  if (!analysisData) return

  ctx.globalCompositeOperation = 'lighter'

  const color = PHOSPHOR_COLORS[scope.color]
  const flicker = 1 - Math.random() * scope.flickerAmount
  const alpha = Math.min(1, 0.9 * flicker)
  const params = {
    gain: scope.gain,
    density: scope.density,
    beamWidth: scope.beamWidth,
  }
  const { timeDomainLeft, timeDomainRight, frequencyData } = analysisData

  if (scope.mode === 'waveform') {
    drawWaveform(ctx, size, size, color, alpha, timeDomainLeft, params)
  } else if (scope.mode === 'lissajous') {
    drawLissajous(
      ctx,
      size,
      size,
      color,
      alpha,
      timeDomainLeft,
      timeDomainRight,
      params
    )
  } else if (scope.mode === 'spectrum') {
    drawSpectrum(ctx, size, size, color, alpha, frequencyData, params)
  }
}

/** Draws the trace with bloom, scanlines and noise. */
function drawGlass(
  ctx: CanvasRenderingContext2D,
  trace: Layer,
  size: number,
  scope: ScopeParams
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
    const imageData = ctx.getImageData(0, 0, size, size)
    const data = imageData.data
    const noiseScale = scope.noiseAmount * 50
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * noiseScale
      data[i] = Math.max(0, Math.min(255, data[i] + noise))
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise))
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise))
    }
    ctx.putImageData(imageData, 0, 0)
  }
}

/**
 * Returns a function that draws the scope's square screen. Each
 * drawer keeps its own fading trace.
 */
export function createScreenDrawer(): ScreenDrawer {
  const trace = createLayer()

  return (target, size, analysisData, scope) => {
    resizeLayer(trace, size, size)
    drawTrace(trace, size, analysisData, scope)
    drawGlass(target, trace, size, scope)
  }
}
