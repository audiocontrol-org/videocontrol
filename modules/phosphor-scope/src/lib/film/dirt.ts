import { TICKS_PER_PICTURE } from '@/lib/filmTime'

/** Something that lies on the film for a while. */
export interface Dirt {
  opacity: number
  /** How much longer it stays, in ticks. */
  life: number
  /** Light dirt shows on dark areas, and dark dirt on light ones. */
  bright: boolean
}

/**
 * Counts down the life of each piece of dirt for the next picture. A piece must
 * have at least half a picture left, so that lives are rounded, not lengthened.
 */
export function ageDirt<T extends Dirt>(dirt: T[]): T[] {
  return dirt
    .map((piece) => ({ ...piece, life: piece.life - TICKS_PER_PICTURE }))
    .filter(({ life }) => life >= TICKS_PER_PICTURE / 2)
}

export function dirtColor({ bright }: Dirt, opacity: number): string {
  return `rgba(${bright ? '240, 235, 225' : '20, 15, 10'}, ${opacity})`
}
