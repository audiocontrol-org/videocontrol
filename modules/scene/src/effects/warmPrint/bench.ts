/** The WebGL set-up of the print for one size. */
import { createNoiseTexture } from '../../gl/noise'
import { createContext } from '../../gl/context'
import { createWorkshop } from '../../gl/workshop'
import { SPACE_WIDTH } from '../../space'
import { GRAIN_SIZE, printGrain } from './print'

export function createBench(seed: number, width: number, height: number) {
  const { canvas, gl } = createContext(width, height, 'The warm print')
  const scale = width / SPACE_WIDTH
  const workshop = createWorkshop(gl, { width, height, scale })
  return {
    canvas,
    workshop,
    grain: createNoiseTexture(gl, GRAIN_SIZE, printGrain(seed, scale)),
    scale,
    /** Frees the context, of which a page can have only a few. */
    close: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  }
}

export type Bench = ReturnType<typeof createBench>

/** What keepOne keeps: something of one size that must be closed. */
interface Sized {
  canvas: { width: number; height: number }
  close(): void
}

/**
 * Returns a function that gives the one thing of a size. A new size closes the
 * old one first. Nothing closed is ever given again, also when making the new
 * one fails.
 */
export function keepOne<Made extends Sized>(
  make: (width: number, height: number) => Made
): (size: { width: number; height: number }) => Made {
  let kept: Made | undefined
  return ({ width, height }) => {
    if (kept?.canvas.width === width && kept.canvas.height === height) {
      return kept
    }
    kept?.close()
    kept = undefined
    kept = make(width, height)
    return kept
  }
}
