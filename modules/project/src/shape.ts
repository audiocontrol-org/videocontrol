/** Checks the shape of what was read from a file. */
import type { z } from 'zod'

/** Returns the value in its shape, or says what is wrong and in which file. */
export function readShape<Shape extends z.ZodType>(
  shape: Shape,
  value: unknown,
  where: string
): z.output<Shape> {
  const { success, data, error } = shape.safeParse(value)
  if (success) return data
  const problems = error.issues.map(({ path, message }) =>
    path.length === 0 ? message : `${path.join('.')}: ${message}`
  )
  throw new Error(`${where} is not as it should be. ${problems.join('. ')}`)
}
