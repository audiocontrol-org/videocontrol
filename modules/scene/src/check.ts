/** Checks of numbers that would otherwise draw a wrong picture in silence. */

/** The names are plain words, so that a check in a loop builds no strings. */
function must(holds: boolean, name: string, rule: string, value: number): void {
  if (!holds) throw new Error(`The ${name} must be ${rule}, not ${value}`)
}

export function finite(value: number, name: string): void {
  must(Number.isFinite(value), name, 'a finite number', value)
}

export function atLeastZero(value: number, name: string): void {
  must(Number.isFinite(value) && value >= 0, name, '0 or more', value)
}

export function aboveZero(value: number, name: string): void {
  must(Number.isFinite(value) && value > 0, name, 'above 0', value)
}

export function fraction(value: number, name: string): void {
  must(value >= 0 && value <= 1, name, 'from 0 to 1', value)
}

export function wholeNumber(value: number, name: string): void {
  must(Number.isSafeInteger(value), name, 'a whole number', value)
}

export function wholeAboveZero(value: number, name: string): void {
  const holds = Number.isSafeInteger(value) && value > 0
  must(holds, name, 'a whole number above 0', value)
}

/** Whether data from outside, such as JSON, is an object with named values. */
export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
