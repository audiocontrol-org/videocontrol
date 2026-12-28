import { get2dContext } from '@videocontrol/video-core'

/** An offscreen canvas. */
export interface Layer {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
}

export function createLayer(): Layer {
  const canvas = document.createElement('canvas')
  return { canvas, ctx: get2dContext(canvas, 'a drawing layer') }
}

/**
 * Changes the size only when needed, because that clears the canvas. Returns
 * whether it did.
 */
export function resizeLayer(
  { canvas }: Pick<Layer, 'canvas'>,
  width: number,
  height: number
): boolean {
  if (canvas.width === width && canvas.height === height) return false
  canvas.width = width
  canvas.height = height
  return true
}
