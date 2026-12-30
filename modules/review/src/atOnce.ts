/** Does the same for many, a few at a time. */
export async function atOnce<Item>(
  items: readonly Item[],
  most: number,
  run: (item: Item) => Promise<void>
): Promise<void> {
  const waiting = items.values()
  await Promise.all(
    Array.from({ length: most }, async () => {
      // All of them take from the same row
      for (const item of waiting) await run(item)
    })
  )
}
