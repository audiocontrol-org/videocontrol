/** Returns a canvas's 2D context, or throws an error that says what needs it. */
export function get2dContext(
  canvas: HTMLCanvasElement,
  purpose: string,
  settings?: CanvasRenderingContext2DSettings
): CanvasRenderingContext2D
export function get2dContext(
  canvas: Pick<OffscreenCanvas, 'getContext'>,
  purpose: string,
  settings?: CanvasRenderingContext2DSettings
): OffscreenCanvasRenderingContext2D
export function get2dContext(
  canvas: {
    getContext(
      contextId: '2d',
      settings?: CanvasRenderingContext2DSettings
    ): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null
  },
  purpose: string,
  settings?: CanvasRenderingContext2DSettings
) {
  const ctx = canvas.getContext('2d', settings)
  if (!ctx) {
    throw new Error(`Cannot create a 2D canvas context for ${purpose}`)
  }
  return ctx
}
