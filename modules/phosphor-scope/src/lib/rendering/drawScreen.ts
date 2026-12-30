import type { VisualizationMode } from '@videocontrol/video-core'
import {
  createLayer,
  createSpeckleDrawer,
  resizeLayer,
  seededRandom,
  TICKS_PER_SECOND,
} from '@videocontrol/animation'
import type { Layer, Random } from '@videocontrol/animation'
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

/**
 * What old traces lose besides the fade. A canvas rounds to whole levels, so the
 * fade alone would leave them at up to 25 of 255 levels for good.
 */
const LEVELS_PER_TICK = 8 / TICKS_PER_SECOND

/** Takes some of the 255 levels from every pixel, down to black at most. */
function subtractLevels(
  ctx: CanvasRenderingContext2D,
  { width, height }: Screen,
  levels: number
): void {
  // There is no way to subtract, but adding to the inverted picture is the same
  const steps = [
    ['difference', 255],
    ['lighter', levels],
    ['difference', 255],
  ] as const
  for (const [operation, level] of steps) {
    ctx.globalCompositeOperation = operation
    ctx.fillStyle = `rgb(${level}, ${level}, ${level})`
    ctx.fillRect(0, 0, width, height)
  }
}

/** Keeps the beam and the bloom as large relative to the screen. */
function lineScale({ width, height }: Screen): number {
  return Math.sqrt(width * height) / TUNED_SIZE
}

/**
 * Adds a trace for each sound, and fades the ones before it. Takes the levels
 * that are still to be subtracted, and returns those left for the next picture.
 */
function drawTraces(
  { ctx }: Layer,
  screen: Screen,
  sounds: Sound[],
  scope: ScopeParams,
  levelsDue: number
): number {
  let due = levelsDue
  for (const { analysisData, ticks } of sounds) {
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = `rgba(0, 0, 0, ${1 - scope.persistence ** ticks})`
    ctx.fillRect(0, 0, screen.width, screen.height)
    due += ticks * LEVELS_PER_TICK
    if (due >= 1) {
      const levels = Math.floor(due)
      subtractLevels(ctx, screen, levels)
      due -= levels
    }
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
  return due
}

/** Draws the traces with bloom, scanlines and noise. */
function drawGlass(
  ctx: CanvasRenderingContext2D,
  traces: Layer,
  screen: Screen,
  scope: ScopeParams,
  drawNoise: ReturnType<typeof createSpeckleDrawer>,
  random: Random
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
    drawNoise(ctx, screen, scope.noiseAmount * NOISE_LEVELS, random)
  }
}

/**
 * Returns a function that draws the scope's screen over the whole target.
 * Each drawer keeps its own fading traces.
 */
export function createScreenDrawer(seed: number): ScreenDrawer {
  const traces = createLayer()
  const drawNoise = createSpeckleDrawer(1)
  const random = seededRandom(seed)
  let levelsDue = 0

  return (target, screen, sounds, scope) => {
    resizeLayer(traces, screen.width, screen.height)
    levelsDue = drawTraces(traces, screen, sounds, scope, levelsDue)
    drawGlass(target, traces, screen, scope, drawNoise, random)
  }
}
