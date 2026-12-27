import { createLayer, resizeLayer } from '@/lib/canvas/layer'

/** Levels of brightness either way at an amount of 1. */
const NOISE_LEVELS = 125
/** The noise is one tile, repeated over the screen and new in each picture. */
const TILE = 256

/**
 * Fills pixels with faint white or black at random. Over black, that lightens
 * by up to the number of levels, and over white it darkens by as much.
 */
export function fillNoise(pixels: Uint8ClampedArray, amount: number): void {
  for (let i = 0; i < pixels.length; i += 4) {
    const noise = (Math.random() * 2 - 1) * amount * NOISE_LEVELS
    pixels[i] = pixels[i + 1] = pixels[i + 2] = noise > 0 ? 255 : 0
    pixels[i + 3] = Math.abs(noise)
  }
}

/** Returns a function that makes each pixel a little lighter or darker. */
export function createNoiseDrawer() {
  const tile = createLayer()
  resizeLayer(tile, TILE, TILE)
  const image = tile.ctx.createImageData(TILE, TILE)

  return (ctx: CanvasRenderingContext2D, size: number, amount: number) => {
    fillNoise(image.data, amount)
    tile.ctx.putImageData(image, 0, 0)
    for (let y = 0; y < size; y += TILE) {
      for (let x = 0; x < size; x += TILE) ctx.drawImage(tile.canvas, x, y)
    }
  }
}
