/** What the drawing tests share: sizes, and how to read a picture. */
import { createLayer, resizeLayer } from '@videocontrol/animation'
import { errorMessage } from '@videocontrol/video-core'
import { createReader } from '../../src/page/reader'

export const SEED = 7
export const LARGE = { width: 640, height: 360 }
export const SMALL = { width: 320, height: 180 }

export async function hash(pixels: ImageData): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', pixels.data)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
}

/** A picture with a canvas for effects, which take no offscreen one. */
export function pictureOf(size: { width: number; height: number }) {
  const layer = createLayer()
  resizeLayer(layer, size.width, size.height)
  return { ...layer, read: createReader(size.width, size.height) }
}

/** The pixels of what was drawn with paper or a press. */
export function pixelsOf(material: { canvas: OffscreenCanvas }): ImageData {
  const { ctx, canvas, read } = pictureOf(material.canvas)
  ctx.drawImage(material.canvas, 0, 0)
  return read(canvas)
}

const NOTHING = 'nothing was thrown'

export const thrownBy = (draw: () => void): string => {
  try {
    draw()
  } catch (error) {
    return errorMessage(error)
  }
  return NOTHING
}

/** The lowest and highest level of a channel over some pixels. */
export function range(
  { data, width }: ImageData,
  channel: number,
  isIn: (x: number, y: number) => boolean
): [low: number, high: number] {
  let [low, high] = [255, 0]
  for (let i = 0; i < data.length / 4; i++) {
    if (!isIn(i % width, Math.floor(i / width))) continue
    const level = data[4 * i + channel]
    low = Math.min(low, level)
    high = Math.max(high, level)
  }
  return [low, high]
}
