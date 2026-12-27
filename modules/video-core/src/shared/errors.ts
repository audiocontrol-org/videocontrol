/** Returns a thrown value as an Error, whatever its type. */
export function toError(thrown: unknown): Error {
  return thrown instanceof Error ? thrown : new Error(String(thrown))
}

/** The text to show for a thrown value. */
export function errorMessage(thrown: unknown): string {
  return toError(thrown).message
}
