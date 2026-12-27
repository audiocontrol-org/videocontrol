/** Shapes drawn with the 2D canvas, as pictures that shaders can sample. */
import { get2dContext } from '@videocontrol/video-core'
import type { Target, Targets } from './targets'

export type Paint = (pen: OffscreenCanvasRenderingContext2D) => void

/** The parts of a pen that are set up before painting. */
export interface PenState extends Pick<
  OffscreenCanvasRenderingContext2D,
  'save' | 'restore' | 'clearRect' | 'fillStyle'
> {
  setTransform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number
  ): void
}

/**
 * Paints on a surface that is cleared first, with a white fill and the given
 * scale. It leaves no setting behind, also when the painting throws.
 */
export function paintAfresh<Pen extends PenState>(
  pen: Pen,
  { width, height, scale }: { width: number; height: number; scale: number },
  paint: (pen: Pen) => void
): void {
  pen.save()
  try {
    pen.clearRect(0, 0, width, height)
    pen.setTransform(scale, 0, 0, scale, 0, 0)
    pen.fillStyle = '#fff'
    paint(pen)
  } finally {
    pen.restore()
  }
}

/**
 * Returns a function that paints into a new target, to be released by the
 * caller.
 */
export function createSurface(
  gl: WebGL2RenderingContext,
  targets: Targets,
  width: number,
  height: number,
  scale: number
): (paint: Paint) => Target {
  const pen = get2dContext(new OffscreenCanvas(width, height), 'drawing')

  return (paint) => {
    paintAfresh(pen, { width, height, scale }, paint)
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
