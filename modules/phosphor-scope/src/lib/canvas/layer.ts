/** An offscreen canvas. */
export interface Layer {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
}

export function createLayer(): Layer {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Cannot create a drawing layer: no 2D canvas context')
  }
  return { canvas, ctx }
}

/**
 * Changes the size only when needed, because that clears the canvas. Returns
 * whether it did.
 */
export function resizeLayer(
  { canvas }: Layer,
  width: number,
  height: number
): boolean {
  if (canvas.width === width && canvas.height === height) return false
  canvas.width = width
  canvas.height = height
  return true
}
