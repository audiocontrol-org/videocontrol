/** Fragment shaders, each drawn over the whole of what it draws into. */
import { made } from './context'

const VERTEX = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0,1); }`

/**
 * How every fragment shader starts: uv is the place from 0 to 1, o the color,
 * and px the size of one pixel of the picture that is drawn into.
 */
export const FRAGMENT_HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 px;`

function compile(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader {
  const shader = made(gl.createShader(type), 'a shader')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(
      `A shader did not compile: ${gl.getShaderInfoLog(shader)}\n${source}`
    )
  }
  return shader
}

function link(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string
): WebGLProgram {
  const program = made(gl.createProgram(), 'a program')
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment))
  gl.bindAttribLocation(program, 0, 'p')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(
      `A shader did not link: ${gl.getProgramInfoLog(program)}\n${fragment}`
    )
  }
  return program
}

/**
 * Returns a function that gives the program of a fragment shader, made once. The
 * vertex shader covers everything, unless another one is given.
 */
export function createPrograms(gl: WebGL2RenderingContext, vertex = VERTEX) {
  const known = new Map<string, WebGLProgram>()
  return (fragment: string): WebGLProgram => {
    const program = known.get(fragment) ?? link(gl, vertex, fragment)
    known.set(fragment, program)
    return program
  }
}
