/** What a WebGL 2 context must be able to do, and errors that say what not. */

/** The parts of a context that the checks ask. */
export interface ContextFeatures {
  isContextLost(): boolean
  getExtension(
    name: 'EXT_color_buffer_float' | 'OES_texture_float_linear'
  ): unknown
}

/** Drawing on a lost context does nothing, without any error of its own. */
export function assertNotLost(
  gl: Pick<ContextFeatures, 'isContextLost'>
): void {
  if (gl.isContextLost()) {
    throw new Error('The WebGL graphics context was lost')
  }
}

/** Throws unless the context can draw to and blend floating-point textures. */
export function checkContext(gl: ContextFeatures): void {
  assertNotLost(gl)
  for (const name of [
    'EXT_color_buffer_float',
    'OES_texture_float_linear',
  ] as const) {
    if (!gl.getExtension(name)) {
      throw new Error(`WebGL 2 here lacks the extension ${name}`)
    }
  }
}

/**
 * A new canvas of this size with its own WebGL 2 context. The name says who
 * needs it, if there is none.
 */
export function createContext(width: number, height: number, name: string) {
  const canvas = new OffscreenCanvas(width, height)
  const gl = canvas.getContext('webgl2', {
    preserveDrawingBuffer: true,
    antialias: false,
  })
  if (!gl) throw new Error(`${name} needs WebGL 2, which is not available here`)
  return { canvas, gl }
}

/** Returns what WebGL made, or throws an error that says what it could not. */
export function made<T>(value: T | null, what: string): T {
  if (value === null) throw new Error(`WebGL could not make ${what}`)
  return value
}
