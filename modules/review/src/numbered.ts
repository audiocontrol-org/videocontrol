/** An entry that says what holds. It counts its changes, so that none is lost. */
import type { z } from 'zod'
import { encode, readEntry, type ReviewStore } from '@/store'

export function numberedEntry<Shape extends z.ZodType<{ number: number }>>(
  key: string,
  shape: Shape
) {
  type Value = z.output<Shape>
  type Next = Omit<Value, 'number'>
  const find = (store: ReviewStore) => readEntry(store, key, shape)

  /** Undefined if it was never written. */
  const read = async (store: ReviewStore): Promise<Value | undefined> =>
    (await find(store))?.value

  /**
   * False if `seen` is not the newest number. That of a new entry is 0. `first`
   * is done before it is written.
   */
  async function change(
    store: ReviewStore,
    seen: number,
    next: Next,
    first?: (before: Value | undefined) => Promise<void>
  ): Promise<boolean> {
    const found = await find(store)
    if ((found?.value.number ?? 0) !== seen) return false
    await first?.(found?.value)
    const value = encode({ ...next, number: seen + 1 })
    return store.set(key, value, found?.mark ?? null)
  }

  /** Wins over every other change. False if there is nothing to change. */
  async function enforce(
    store: ReviewStore,
    nextOf: (before: Value) => Next
  ): Promise<boolean> {
    for (;;) {
      const before = await read(store)
      if (!before) return false
      if (await change(store, before.number, nextOf(before))) return true
    }
  }
  return { read, change, enforce }
}
