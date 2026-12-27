/** Levels of brightness either way at an amount of 1. */
const NOISE_LEVELS = 125

/**
 * Makes each pixel a little lighter or darker at random. The array rounds and
 * limits the values by itself.
 */
export function addNoise(pixels: Uint8ClampedArray, amount: number): void {
  for (let i = 0; i < pixels.length; i += 4) {
    const noise = (Math.random() * 2 - 1) * amount * NOISE_LEVELS
    pixels[i] += noise
    pixels[i + 1] += noise
    pixels[i + 2] += noise
  }
}
