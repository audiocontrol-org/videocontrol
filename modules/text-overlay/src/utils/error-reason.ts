/** What a caught value says went wrong. Anything can be thrown, not only errors. */
export function errorReason(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}
