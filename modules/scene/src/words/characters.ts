/** A fixed locale, so that a text is split the same on every computer. */
const SEGMENTER = new Intl.Segmenter('en', { granularity: 'grapheme' })

/**
 * The characters of a text as a reader sees them: an accent stays with its
 * letter, and a joined emoji stays whole.
 */
export function characters(text: string): string[] {
  return Array.from(SEGMENTER.segment(text), (part) => part.segment)
}
