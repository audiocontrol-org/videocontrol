/** Lists of numbers that a shader reads with texelFetch. */
import { createTexture } from './targets'

export interface DataTexture {
  readonly texture: WebGLTexture
  /** Each row is a list of places, and each place has four numbers. */
  fill(...rows: (readonly (readonly number[])[])[]): void
}

export function createDataTexture(gl: WebGL2RenderingContext): DataTexture {
  const texture = createTexture(gl, gl.CLAMP_TO_EDGE)
  return {
    texture,
    fill(...rows) {
      const values = new Float32Array(rows.flat(2))
      const width = rows[0].length
      gl.bindTexture(gl.TEXTURE_2D, texture)
      // Drawings are uploaded with this on, and it would change the numbers
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA32F,
        width,
        rows.length,
        0,
        gl.RGBA,
        gl.FLOAT,
        values
      )
    },
  }
}
