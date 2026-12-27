/** Something that lies on the film for a number of pictures. */
export interface Dirt {
  opacity: number
  /** How many more pictures show it. */
  life: number
  /** Light dirt shows on dark areas, and dark dirt on light ones. */
  bright: boolean
}

/** Counts down the life of each piece of dirt, and leaves out those at the end. */
export function ageDirt<T extends Dirt>(dirt: T[]): T[] {
  return dirt.filter((piece) => piece.life-- > 0)
}

export function dirtColor({ bright }: Dirt, opacity: number): string {
  return `rgba(${bright ? '240, 235, 225' : '20, 15, 10'}, ${opacity})`
}
