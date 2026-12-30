/** One drawing of a fragment shader with its values. */
import { assertNotLost, made } from './context'
import { createPrograms } from './program'
import type { Target } from './targets'

/** A number, a vec2, a vec3, or a picture to sample. */
export type Uniform =
  | number
  | readonly [number, number]
  | readonly [number, number, number]
  | Target
  | WebGLTexture

export type Uniforms = Readonly<Record<string, Uniform>>

/** Draws into a target, or onto the canvas of the context for null. */
export type Pass = (
  fragment: string,
  to: Target | null,
  values: Uniforms
) => void

/** Gives the program that is in use its values. */
export function setUniforms(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  values: Uniforms
): void {
  let unit = 0
  for (const [name, value] of Object.entries(values)) {
    const at = gl.getUniformLocation(program, name)
    if (typeof value === 'number') {
      gl.uniform1f(at, value)
    } else if (value instanceof WebGLTexture || 'texture' in value) {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(
        gl.TEXTURE_2D,
        value instanceof WebGLTexture ? value : value.texture
      )
      gl.uniform1i(at, unit++)
    } else if (value.length === 2) {
      gl.uniform2f(at, value[0], value[1])
    } else {
      gl.uniform3f(at, value[0], value[1], value[2])
    }
  }
}

export function createPass(gl: WebGL2RenderingContext): Pass {
  const programFor = createPrograms(gl)
  // One triangle that covers everything, in its own vertex array so that it
  // leaves alone whatever else uses the context
  const triangle = made(gl.createVertexArray(), 'a vertex array')
  gl.bindVertexArray(triangle)
  gl.bindBuffer(gl.ARRAY_BUFFER, made(gl.createBuffer(), 'a buffer'))
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  )
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  return (fragment, to, values) => {
    assertNotLost(gl)
    const program = programFor(fragment)
    const width = to?.width ?? gl.drawingBufferWidth
    const height = to?.height ?? gl.drawingBufferHeight
    gl.useProgram(program)
    gl.bindVertexArray(triangle)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.framebuffer ?? null)
    gl.viewport(0, 0, width, height)

    setUniforms(gl, program, { px: [1 / width, 1 / height], ...values })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
