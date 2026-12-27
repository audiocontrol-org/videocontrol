/** Textures, and pictures that can be drawn into. */
import { made } from './context'

/** A picture that passes can draw into and read from. */
export interface Target {
  readonly texture: WebGLTexture
  readonly framebuffer: WebGLFramebuffer
  readonly width: number
  readonly height: number
}

export interface Targets {
  /** A target of this size, with old or no content. */
  take(width: number, height: number): Target
  /** Gives targets back, so that they can be taken again. */
  release(...targets: Target[]): void
}

/** A new texture with smooth sampling, left bound for its content. */
export function createTexture(
  gl: WebGL2RenderingContext,
  wrap: number
): WebGLTexture {
  const texture = made(gl.createTexture(), 'a texture')
  gl.bindTexture(gl.TEXTURE_2D, texture)
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
    gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR)
  }
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D, side, wrap)
  }
  return texture
}

function createTarget(
  gl: WebGL2RenderingContext,
  width: number,
  height: number
): Target {
  const texture = createTexture(gl, gl.CLAMP_TO_EDGE)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA16F,
    width,
    height,
    0,
    gl.RGBA,
    gl.HALF_FLOAT,
    null
  )
  const framebuffer = made(gl.createFramebuffer(), 'a frame buffer')
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0
  )
  return { texture, framebuffer, width, height }
}

/** Keeps released targets, because making new ones for each pass is slow. */
export function createTargets(gl: WebGL2RenderingContext): Targets {
  const free: Target[] = []
  return {
    take(width, height) {
      const at = free.findIndex((t) => t.width === width && t.height === height)
      return at < 0 ? createTarget(gl, width, height) : free.splice(at, 1)[0]
    },
    release(...targets) {
      free.push(...targets)
    },
  }
}
