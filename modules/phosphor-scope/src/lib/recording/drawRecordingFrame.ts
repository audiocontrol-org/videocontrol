import type { AudioEngine, VideoRecorder } from '@videocontrol/video-core'
import { useFilmStore, useScopeStore } from '@/stores'
import {
  PHOSPHOR_COLORS,
  drawLissajous,
  drawSpectrum,
  drawWaveform,
} from '@/lib/rendering'
import {
  calculateFlicker,
  calculateWeave,
  drawDust,
  drawFilmGrain,
  drawLightLeak,
  drawScratches,
} from '@/lib/film'
import type { DustParticle, Scratch } from '@/lib/film'
import { drawBezel, layoutBezel } from '@/lib/bezel'

type AnalysisSource = Pick<AudioEngine, 'getAnalysisData'>
type FrameTarget = Pick<
  VideoRecorder,
  'getRecordingCanvas' | 'getRecordingContext'
>
type ScopeSettings = ReturnType<typeof useScopeStore.getState>
type FilmSettings = ReturnType<typeof useFilmStore.getState>

interface Layer {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
}

interface FilmState {
  grainLayer: Layer
  scratchLayer: Layer
  dustLayer: Layer
  leakLayer: Layer
  scratches: Scratch[]
  dust: DustParticle[]
}

function createLayer(): Layer {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('no 2D canvas context')
  }
  return { canvas, ctx }
}

function resizeLayer({ canvas }: Layer, width: number, height: number): void {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
}

/** Fades the previous trace and adds the current one. */
function drawTrace(
  { ctx }: Layer,
  size: number,
  engine: AnalysisSource,
  scope: ScopeSettings
): void {
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = `rgba(0, 0, 0, ${1 - scope.persistence})`
  ctx.fillRect(0, 0, size, size)

  const analysisData = engine.getAnalysisData()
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
function drawScreen(
  { ctx }: Layer,
  trace: Layer,
  size: number,
  scope: ScopeSettings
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
 * Applies the film effects to the whole frame. Each effect clears or covers its
 * own layer before drawing.
 */
function drawFilm(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timestamp: number,
  film: FilmSettings,
  state: FilmState
): void {
  const { grainLayer, scratchLayer, dustLayer, leakLayer } = state
  for (const layer of [grainLayer, scratchLayer, dustLayer, leakLayer]) {
    resizeLayer(layer, width, height)
  }

  if (film.grain > 0) {
    drawFilmGrain(grainLayer.ctx, width, height)
    ctx.globalAlpha = film.grain * 0.4
    ctx.globalCompositeOperation = 'overlay'
    ctx.drawImage(grainLayer.canvas, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }

  if (film.scratches > 0) {
    state.scratches = drawScratches(
      scratchLayer.ctx,
      width,
      height,
      state.scratches,
      film.scratches
    )
    ctx.globalAlpha = film.scratches
    ctx.drawImage(scratchLayer.canvas, 0, 0)
    ctx.globalAlpha = 1
  }

  if (film.dust > 0) {
    state.dust = drawDust(dustLayer.ctx, width, height, state.dust, film.dust)
    ctx.globalAlpha = film.dust
    ctx.drawImage(dustLayer.canvas, 0, 0)
    ctx.globalAlpha = 1
  }

  if (film.lightLeaks > 0) {
    drawLightLeak(leakLayer.ctx, width, height, timestamp, film.lightLeaks)
    ctx.drawImage(leakLayer.canvas, 0, 0)
  }

  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.25,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.7
  )
  vignette.addColorStop(0, 'transparent')
  vignette.addColorStop(0.7, 'rgba(0,0,0,0.15)')
  vignette.addColorStop(1, 'rgba(0,0,0,0.5)')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, width, height)

  const brightness = calculateFlicker(timestamp, film.flicker)
  if (brightness < 1) {
    ctx.fillStyle = `rgba(0,0,0,${1 - brightness})`
    ctx.fillRect(0, 0, width, height)
  } else if (brightness > 1) {
    ctx.fillStyle = `rgba(255,255,255,${(brightness - 1) * 0.3})`
    ctx.fillRect(0, 0, width, height)
  }

  if (film.colorFade > 0) {
    applySepia(ctx, width, height, film.colorFade)
  }
}

function applySepia(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount: number
): void {
  const imageData = ctx.getImageData(0, 0, width, height)
  const data = imageData.data
  const mix = (original: number, sepia: number) =>
    Math.min(255, original * (1 - amount) + sepia * amount)

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    data[i] = mix(r, r * 0.393 + g * 0.769 + b * 0.189)
    data[i + 1] = mix(g, r * 0.349 + g * 0.686 + b * 0.168)
    data[i + 2] = mix(b, r * 0.272 + g * 0.534 + b * 0.131)
  }

  ctx.putImageData(imageData, 0, 0)
}

/**
 * Returns a function that draws one video frame to the recording canvas. Each
 * drawer has its own trace and film effect state, so make one per recording.
 * All canvases are created here, so that a missing context is found at the start.
 */
export function createFrameDrawer(
  engine: AnalysisSource,
  recorder: FrameTarget
): (timestamp: number) => void {
  const trace = createLayer()
  const screen = createLayer()
  const filmState: FilmState = {
    grainLayer: createLayer(),
    scratchLayer: createLayer(),
    dustLayer: createLayer(),
    leakLayer: createLayer(),
    scratches: [],
    dust: [],
  }

  return (timestamp) => {
    // Read on every frame, so that control changes reach the video
    const scope = useScopeStore.getState()
    const film = useFilmStore.getState()

    const ctx = recorder.getRecordingContext()
    const { width, height } = recorder.getRecordingCanvas()

    const layout = layoutBezel(width, height, 0.95)
    const { x: crtX, y: crtY } = layout.crt
    const crtSize = Math.ceil(layout.crt.size)
    resizeLayer(trace, crtSize, crtSize)
    resizeLayer(screen, crtSize, crtSize)

    drawTrace(trace, crtSize, engine, scope)
    drawScreen(screen, trace, crtSize, scope)

    const weave = calculateWeave(timestamp, film.weave)
    ctx.save()
    ctx.translate(weave.x, weave.y)

    ctx.fillStyle = '#000000'
    ctx.fillRect(-10, -10, width + 20, height + 20)

    // The screen is circular, with the bezel over its edge
    ctx.save()
    ctx.beginPath()
    ctx.arc(crtX + crtSize / 2, crtY + crtSize / 2, crtSize / 2, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(screen.canvas, crtX, crtY, crtSize, crtSize)
    ctx.restore()
    drawBezel(ctx, layout)

    ctx.restore()

    drawFilm(ctx, width, height, timestamp, film, filmState)
  }
}
