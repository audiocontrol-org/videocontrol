/** The pages of a review besides the first. The gate and the pages use them. */
export const PATHS = [
  ...(['story', 'scrapbook', 'foundations', 'archive', 'responses'] as const),
] as const

/** All pages lie beside each other, wherever the review is. */
export type PagePath = './' | (typeof PATHS)[number]
