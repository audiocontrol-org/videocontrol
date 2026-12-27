/** Returns the next number, at least 0 and below 1. */
export type Random = () => number

const STEP = 0x6d2b79f5

/** Scrambles 32 bits, so that neighboring states give unrelated results. */
function mix(state: number): number {
  let t = state
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return (t ^ (t >>> 14)) >>> 0
}

function bits(value: number, what: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`A random ${what} must be a whole number, not ${value}`)
  }
  return value >>> 0
}

/** The same seed and keys always give the same numbers. */
export function seededRandom(seed: number, ...keys: number[]): Random {
  let state = keys.reduce(
    (folded, key) => mix((mix((folded + STEP) >>> 0) + bits(key, 'key')) >>> 0),
    bits(seed, 'seed')
  )
  return () => {
    state = (state + STEP) >>> 0
    return mix(state) / 4294967296
  }
}
