import { createLayer, resizeLayer } from './layer'

/** The noise is one tile, repeated over the area and new in each picture. */
const TILE = 256

/**
 * Fills pixels with faint white or black at random. Over black, that lightens
 * by up to the number of levels, and over white it darkens by as much.
 */
export function fillNoise(pixels: Uint8ClampedArray, levels: number): void {
  for (let i = 0; i < pixels.length; i += 4) {
    const noise = (Math.random() * 2 - 1) * levels
    pixels[i] = pixels[i + 1] = pixels[i + 2] = noise > 0 ? 255 : 0
    pixels[i + 3] = Math.abs(noise)
  }
}

/**
 * Returns a function that covers an area with noise of up to a number of
 * levels. Its grains have the given size in pixels. Above 1, they get soft
 * edges.
 */
export function createNoiseDrawer(grainSize: number) {
  const tile = createLayer()
  resizeLayer(tile, TILE, TILE)
  const image = tile.ctx.createImageData(TILE, TILE)
  // Whole pixels, because the tiles would fade at their edges otherwise
  const side = Math.round(TILE * grainSize)

  return (
    ctx: CanvasRenderingContext2D,
    { width, height }: { width: number; height: number },
    levels: number
  ) => {
    fillNoise(image.data, levels)
    tile.ctx.putImageData(image, 0, 0)
    for (let y = 0; y < height; y += side) {
      for (let x = 0; x < width; x += side) {
        ctx.drawImage(tile.canvas, x, y, side, side)
      }
    }
  }
}
