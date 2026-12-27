import { TICKS_PER_PICTURE } from '../../filmTime'

/** Something that lies on the film for a while. */
export interface Dirt {
  opacity: number
  /** Light dirt shows on dark areas, and dark dirt on light ones. */
  bright: boolean
}

/**
 * For how many pictures a life in ticks lasts. A piece must have at least half
 * a picture left, so that lives are rounded, not lengthened.
 */
export function picturesOf(life: number): number {
  return 1 + Math.floor((life - TICKS_PER_PICTURE / 2) / TICKS_PER_PICTURE)
}

export function dirtColor({ bright }: Dirt, opacity: number): string {
  return `rgba(${bright ? '240, 235, 225' : '20, 15, 10'}, ${opacity})`
}
