/** Checks the shape of what was read from a file. */
import { errorMessage } from '@videocontrol/video-core'
import type { z } from 'zod'

export function readJson(content: string, where: string): unknown {
  try {
    return JSON.parse(content)
  } catch (error) {
    throw new Error(`${where} is not valid JSON: ${errorMessage(error)}`)
  }
}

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

/** The first name that stands in a list more than once. */
export const repeated = (names: readonly string[]): string | undefined =>
  names.find((name, index) => names.indexOf(name) !== index)
