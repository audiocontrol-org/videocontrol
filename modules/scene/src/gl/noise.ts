/**
 * Noise for textures that repeat: random values, made soft and then brought to
 * a known strength.
 */
import type { Random } from '../random'
import { createTexture } from './targets'

/** Blurs a square sideways and downwards, wrapping round at its edges. */
function blurWrapped(
  values: Float32Array,
  size: number,
  sigma: number
): Float32Array {
  const radius = Math.ceil(sigma * 3)
  const weights = Array.from({ length: 2 * radius + 1 }, (_, i) =>
    Math.exp((-0.5 * (i - radius) ** 2) / sigma ** 2)
  )
  const total = weights.reduce((sum, weight) => sum + weight)
  const wrap = (i: number) => ((i % size) + size) % size

  const pass = (from: Float32Array, dx: number, dy: number): Float32Array => {
    const to = new Float32Array(from.length)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0
        for (let i = -radius; i <= radius; i++) {
          const at = wrap(y + i * dy) * size + wrap(x + i * dx)
          sum += from[at] * weights[i + radius]
        }
        to[y * size + x] = sum / total
      }
    }
    return to
  }
  return pass(pass(values, 1, 0), 0, 1)
}

/** Moves the values to a mean of 0 and the given standard deviation. */
function withDeviation(values: Float32Array, deviation: number): Float32Array {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  const present = Math.sqrt(
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length
  )
  return values.map((v) => ((v - mean) / present) * deviation)
}

/**
 * A square of noise around 0, row by row. Sigma is the width of its blur in
 * pixels, and deviation is its strength.
 */
export function smoothNoise(
  random: Random,
  size: number,
  sigma: number,
  deviation: number
): Float32Array {
  const values = Float32Array.from({ length: size * size }, () => random())
  return withDeviation(blurWrapped(values, size, sigma), deviation)
}

/** A texture of one number at each place, which repeats. */
export function createNoiseTexture(
  gl: WebGL2RenderingContext,
  size: number,
  values: Float32Array
): WebGLTexture {
  const texture = createTexture(gl, gl.REPEAT)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R32F,
    size,
    size,
    0,
    gl.RED,
    gl.FLOAT,
    values
  )
  return texture
}
