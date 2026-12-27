/** Checks of numbers that would otherwise draw a wrong picture in silence. */

export function atLeastZero(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`The ${name} must be 0 or more, not ${value}`)
  }
}

export function aboveZero(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`The ${name} must be above 0, not ${value}`)
  }
}
