/** What to call an overlay in messages: its id, or its position, such as #1. */
export function overlayName(id: string | undefined, index: number): string {
  return id ?? `#${index + 1}`;
}
