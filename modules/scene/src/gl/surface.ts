/** Shapes drawn with the 2D canvas, as pictures that shaders can sample. */
import type { Target, Targets } from './targets'

export type Paint = (pen: OffscreenCanvasRenderingContext2D) => void

/**
 * Returns a function that paints into a new target, to be released by the
 * caller. Painting starts with a clear surface, a white fill and the given
 * scale, and leaves no setting behind.
 */
export function createSurface(
  gl: WebGL2RenderingContext,
  targets: Targets,
  width: number,
  height: number,
  scale: number
): (paint: Paint) => Target {
  const pen = new OffscreenCanvas(width, height).getContext('2d')
  if (!pen) throw new Error('Cannot create a 2D canvas context for drawing')

  return (paint) => {
    pen.save()
    pen.clearRect(0, 0, width, height)
    pen.setTransform(scale, 0, 0, scale, 0, 0)
    pen.fillStyle = '#fff'
    paint(pen)
    pen.restore()

    const target = targets.take(width, height)
    gl.bindTexture(gl.TEXTURE_2D, target.texture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pen.canvas
    )
    return target
  }
}
