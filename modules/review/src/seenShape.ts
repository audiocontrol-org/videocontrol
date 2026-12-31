/** Small shapes that several files of a review have. */
import { z } from 'zod'

export const text = z.string().regex(/\S/, 'must not be empty')
/** Of something that is named elsewhere. */
export const idShape = z
  .string()
  .regex(/^[a-z0-9-]+$/, 'has only small letters, digits and "-"')

/** One of the two, as a person writes it. */
export const seenShape = {
  picture: text.optional(),
  alt: text.optional(),
  scrap: idShape.optional(),
}
export type WrittenSeen = z.output<z.ZodObject<typeof seenShape>>
