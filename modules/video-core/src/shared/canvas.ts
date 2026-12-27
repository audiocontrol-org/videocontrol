/** Returns a canvas's 2D context, or throws an error that says what needs it. */
export function get2dContext(
  canvas: HTMLCanvasElement,
  purpose: string
): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error(`Cannot create a 2D canvas context for ${purpose}`)
  }
  return ctx
}
