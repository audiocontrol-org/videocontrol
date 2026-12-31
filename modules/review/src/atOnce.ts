/** So many requests are under way at the same moment. */
const MOST = 6

/** Does the same for many, a few at a time. */
export async function atOnce<Item>(
  items: readonly Item[],
  run: (item: Item) => Promise<void>
): Promise<void> {
  const waiting = items.values()
  await Promise.all(
    Array.from({ length: MOST }, async () => {
      // All of them take from the same row
      for (const item of waiting) await run(item)
    })
  )
}
