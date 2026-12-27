/** Returns a canvas's 2D context, or throws an error that says what needs it. */
export function get2dContext(
  canvas: HTMLCanvasElement,
  purpose: string
): CanvasRenderingContext2D
export function get2dContext(
  canvas: Pick<OffscreenCanvas, 'getContext'>,
  purpose: string
): OffscreenCanvasRenderingContext2D
export function get2dContext(
  canvas: {
    getContext(
      contextId: '2d'
    ): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null
  },
  purpose: string
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error(`Cannot create a 2D canvas context for ${purpose}`)
  }
  return ctx
}
