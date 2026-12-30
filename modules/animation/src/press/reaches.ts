/** So far from its edge, in units of the space, glass is still a little darker. */
const DARK_EDGE = 24

/**
 * How far each pass looks for the edge of a pane, in pixels. Each looks half as
 * far as the one before, and together they reach across the dark edge.
 */
export function reachesFor(pixelsPerUnit: number): number[] {
  const farthest = DARK_EDGE * pixelsPerUnit
  const reaches = [1]
  while (2 * reaches[0] - 1 < farthest) reaches.unshift(2 * reaches[0])
  return reaches
}
