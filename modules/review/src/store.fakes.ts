/** A store in memory, for tests. */
import type { ReviewStore, Stored } from '@/store'

export interface FakeStore extends ReviewStore {
  /** The keys that were read, in order. */
  readonly read: string[]
  /** Called before each write. Throws to break off there. */
  beforeWrite: (key: string) => Promise<void> | void
  /** Whether the store answers at all. */
  answers: boolean
}

export function fakeStore(): FakeStore {
  const entries = new Map<string, Stored>()
  let writes = 0
  // Lets others go on in between, as a real one does
  const reach = async () => {
    await Promise.resolve()
    if (!store.answers) throw new Error('The store does not answer: secret')
  }
  const store: FakeStore = {
    ...{ read: [], beforeWrite: () => undefined, answers: true },
    async get(key) {
      await reach()
      store.read.push(key)
      return entries.get(key)
    },
    async set(key, value, mark) {
      await store.beforeWrite(key)
      await reach()
      if ((entries.get(key)?.mark ?? null) !== mark) return false
      writes += 1
      entries.set(key, { value: value.slice(), mark: String(writes) })
      return true
    },
    async list(prefix) {
      await reach()
      return [...entries.keys()].filter((key) => key.startsWith(prefix))
    },
    async delete(key) {
      await store.beforeWrite(key)
      await reach()
      entries.delete(key)
    },
  }
  return store
}
