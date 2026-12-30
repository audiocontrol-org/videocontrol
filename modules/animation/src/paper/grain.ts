/** The surface of the paper, and which part of it each sheet shows. */
import { smoothNoise } from '../gl/noise'
import { seededRandom } from '../random'

/** The side of the grain texture, which repeats. */
export const GRAIN_SIZE = 512

/** The background is the sheet furthest back. The others count up from it. */
export const BACKGROUND_SHEET = 0

/** For shaders: how much lighter or darker the grain makes this place. */
export const GRAIN = `uniform sampler2D grain; uniform vec2 grainAt,grainSize,size;
float grainHere(){ return texture(grain,(uv*size+grainAt)/grainSize).r; }`

/**
 * The paper's surface around 0: fibres, fine speckle and soft unevenness.
 * Scale is the number of output pixels for one unit of the picture's space.
 */
export function paperGrain(seed: number, scale: number): Float32Array {
  const random = seededRandom(seed)
  const noise = (sigma: number, deviation: number) =>
    smoothNoise(random, GRAIN_SIZE, sigma, deviation)
  const fibres = noise(1.6 * scale, 0.013)
  const speckle = noise(0.5, 0.012)
  const unevenness = noise(20 * scale, 0.0095)
  return fibres.map((v, i) => v + speckle[i] + unevenness[i])
}

/**
 * Where a sheet's grain starts, in output pixels. Each sheet has its own place,
 * and each touch moves it from there by -1, 0 or 1 pixel in x and in y.
 */
export function grainPlace(
  seed: number,
  sheet: number,
  touch: number
): [number, number] {
  const own = seededRandom(seed, sheet)
  const moved = seededRandom(seed, sheet, touch)
  const place = () =>
    sheet === BACKGROUND_SHEET ? 40 : Math.floor(own() * 500)
  const nudge = () => Math.floor(moved() * 3) - 1
  return [place() + nudge(), place() + nudge()]
}
