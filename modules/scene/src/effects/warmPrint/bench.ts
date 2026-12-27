/** The WebGL set-up of the print for one size. */
import { smoothNoise, createNoiseTexture } from '../../gl/noise'
import { createContext } from '../../gl/context'
import { createWorkshop } from '../../gl/workshop'
import { seededRandom } from '../../random'
import { SPACE_WIDTH } from '../../space'
import { GRAIN_SIZE } from './print'

export function createBench(seed: number, width: number, height: number) {
  const { canvas, gl } = createContext(width, height, 'The warm print')
  const scale = width / SPACE_WIDTH
  const workshop = createWorkshop(gl, { width, height, scale })
  const values = smoothNoise(seededRandom(seed), GRAIN_SIZE, 0.75 * scale, 1)
  return {
    canvas,
    workshop,
    grain: createNoiseTexture(gl, GRAIN_SIZE, values),
    scale,
    /** Frees the context, of which a page can have only a few. */
    close: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  }
}

export type Bench = ReturnType<typeof createBench>
