import { vi } from 'vitest'

/** A 2D context that accepts every call and draws nothing. */
export function createFakeContext(drawImage = vi.fn()) {
  const pixels = (width: number, height: number) => ({
    data: new Uint8ClampedArray(width * height * 4),
  })
  const gradient = () => ({ addColorStop: () => {} })
  const known: Record<string, unknown> = {
    canvas: { width: 160, height: 90 },
    drawImage,
    createImageData: pixels,
    getImageData: (_x: number, _y: number, width: number, height: number) =>
      pixels(width, height),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
  }
  return new Proxy(known, {
    get: (target, name) => target[String(name)] ?? (() => {}),
  })
}

/** The context of a new canvas, which a test has replaced by a fake. */
export function createTarget(): CanvasRenderingContext2D {
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) throw new Error('The test needs a context for the target')
  return ctx
}
