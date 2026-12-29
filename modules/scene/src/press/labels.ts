/** Finds the pane that each pixel belongs to. */
import { made } from '../gl/context'
import { setUniforms } from '../gl/pass'
import { createPrograms, FRAGMENT_HEAD } from '../gl/program'
import { createDataTexture } from '../gl/data'
import type { Target } from '../gl/targets'
import { parseColor } from '../color'
import { triangles } from './outline'
import type { Area } from './types'

const VERTEX = `#version 300 es
in vec3 p; uniform vec2 space; out vec2 uv; flat out int area;
void main(){ uv=p.xy/space; area=int(p.z); gl_Position=vec4(uv*2.-1.,0,1); }`

/** o.r is the number of the pane from 1, o.g is 1 where the lead is thin, and o.b where print has outlines. */
const NEAREST_PANE = `${FRAGMENT_HEAD} flat in int area; uniform sampler2D areas,panes; uniform vec2 space;
void main(){ vec4 a=texelFetch(areas,ivec2(area,0),0); vec2 at=uv*space; int first=int(a.x),n=int(a.y),best=first; float near=1e9;
for(int i=first;i<first+n;i++){ vec2 d=texelFetch(panes,ivec2(i,0),0).xy-at; float q=dot(d,d); if(q<near){near=q;best=i;} }
o=vec4(float(best+1),a.zw,1); }`

export interface Labels {
  /**
   * Draws the numbers of the panes into a target, the later areas over the
   * earlier ones, and returns what the panes are like: two rows with x, y, tone
   * and glass, and with the color and light.
   */
  draw(areas: readonly Area[], to: Target): WebGLTexture
}

export function createLabels(
  gl: WebGL2RenderingContext,
  space: readonly [number, number],
  scale: number
): Labels {
  const program = createPrograms(gl, VERTEX)(NEAREST_PANE)
  const corners = made(gl.createVertexArray(), 'a vertex array')
  const buffer = made(gl.createBuffer(), 'a buffer')
  gl.bindVertexArray(corners)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
  const areaData = createDataTexture(gl)
  const paneData = createDataTexture(gl)

  return {
    draw(areas, to) {
      let first = 0
      areaData.fill(
        areas.map(({ panes, fine, outlined }) => {
          const row = [first, panes.length, fine ? 1 : 0, outlined ? 1 : 0]
          first += panes.length
          return row
        })
      )
      const panes = areas.flatMap((area) => area.panes)
      paneData.fill(
        panes.map(({ x, y, tone, glass }) => [x, y, tone, glass]),
        panes.map(({ color, light }) => [...parseColor(color), light])
      )

      const mesh = triangles(areas, scale)
      gl.useProgram(program)
      gl.bindVertexArray(corners)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.DYNAMIC_DRAW)
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer)
      gl.viewport(0, 0, to.width, to.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      setUniforms(gl, program, {
        space,
        areas: areaData.texture,
        panes: paneData.texture,
      })
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 3)
      return paneData.texture
    },
  }
}
