export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

// All positions in the photo are in its own pixels

/** The see-through part, where the traces show. */
export const GLASS: Rect = { x: 170, y: 196, width: 784, height: 632 }
/** The lines of the grid that the photo shows on the glass. */
export const GRID: Rect = { x: 201, y: 218, width: 740, height: 590 }

/** Ends where the case does at its lower right, which is not quite level. */
const WHOLE_PANEL: Rect = { x: 17, y: 0, width: 2542, height: 1016 }
/** Ends in the groove beside the screen's surround. */
const SCREEN_SECTION: Rect = { x: 17, y: 0, width: 1041, height: 1027 }
/** A picture at least this wide for its height has room for the whole panel. */
const WIDE_ASPECT = 1.5
/** The share of the picture that the frame may fill in each direction. */
const FILL = 0.95

/** Where the frame is in the picture, and which part of the photo it shows. */
export interface FrameLayout extends Rect {
  source: Rect
}

/** Centers the frame in a picture, as large as fits. */
export function layoutFrame(
  pictureWidth: number,
  pictureHeight: number
): FrameLayout {
  const isWide = pictureWidth / pictureHeight >= WIDE_ASPECT
  const source = isWide ? WHOLE_PANEL : SCREEN_SECTION
  const scale =
    FILL * Math.min(pictureWidth / source.width, pictureHeight / source.height)
  const width = source.width * scale
  const height = source.height * scale
  return {
    source,
    // Whole pixels keep the edges sharp
    x: Math.round((pictureWidth - width) / 2),
    y: Math.round((pictureHeight - height) / 2),
    width,
    height,
  }
}

/** Finds an area of the photo in the picture. */
export function toPicture(layout: FrameLayout, area: Rect): Rect {
  const { source, x, y, width } = layout
  const scale = width / source.width
  return {
    x: x + (area.x - source.x) * scale,
    y: y + (area.y - source.y) * scale,
    width: area.width * scale,
    height: area.height * scale,
  }
}
