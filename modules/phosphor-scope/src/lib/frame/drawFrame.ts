import type { FrameLayout } from './geometry'

/** The radius of the case's corners, in pixels of the photo. */
const CORNER_RADIUS = 30

/** Draws the part of the photo that the layout shows, with round corners. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  photo: CanvasImageSource,
  { source, x, y, width, height }: FrameLayout
): void {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, CORNER_RADIUS * (width / source.width))
  ctx.clip()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    photo,
    source.x,
    source.y,
    source.width,
    source.height,
    x,
    y,
    width,
    height
  )
  ctx.restore()
}
