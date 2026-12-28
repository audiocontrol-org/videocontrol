/** Areas of a picture in whole pixels, and drawing that stays inside one. */
import { ontoTarget, type Rect } from './effect'

type Size = { width: number; height: number }

/** The whole pixels that an area touches. */
export function coveringPixels(area: Rect): Rect {
  const x = Math.floor(area.x)
  const y = Math.floor(area.y)
  return {
    x,
    y,
    width: Math.ceil(area.x + area.width) - x,
    height: Math.ceil(area.y + area.height) - y,
  }
}

/** The whole pixels of a picture that an area touches. */
export function wholePixels(area: Rect, picture: Size): Rect {
  const covering = coveringPixels(area)
  const x = Math.max(0, covering.x)
  const y = Math.max(0, covering.y)
  const width = Math.min(picture.width, covering.x + covering.width) - x
  const height = Math.min(picture.height, covering.y + covering.height) - y
  if (!(width > 0 && height > 0)) {
    throw new Error(
      `The area ${JSON.stringify(area)} is not on the picture of ${picture.width}x${picture.height}`
    )
  }
  return { x, y, width, height }
}

/**
 * Like ontoTarget, but what draw() draws stays inside the area, and everything
 * else stays black.
 */
export function ontoArea(
  target: CanvasRenderingContext2D,
  picture: Size,
  { x, y, width, height }: Rect,
  draw: () => void
): void {
  ontoTarget(target, picture, () => {
    target.beginPath()
    target.rect(x, y, width, height)
    target.clip()
    draw()
  })
}
