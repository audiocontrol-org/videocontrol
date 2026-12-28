/**
 * The key that sets the random numbers of each thing apart. They are below 0:
 * paper counts its sheets from 0 up, and the same seed may draw both.
 */
export const STREAM = {
  film: -1,
  grain: -2,
} as const
