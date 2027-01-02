/** Where a review is kept online. What it can do, and how entries are read. */
import { readJson, readShape } from '@videocontrol/project'
import type { z } from 'zod'

export interface Stored {
  readonly value: Uint8Array
  /** Another one after each change. */
  readonly mark: string
}

/** It never shows an old entry, and never replaces what somebody just wrote. */
export interface ReviewStore {
  get(key: string): Promise<Stored | undefined>
  /**
   * Replaces the entry with this mark. Null: only if there is none yet. False
   * if the entry is another one by now, or is gone.
   */
  set(key: string, value: Uint8Array, mark: string | null): Promise<boolean>
  /** The keys that begin like this. */
  list(prefix: string): Promise<readonly string[]>
  delete(key: string): Promise<void>
}

/** Where what is kept. */
export const KEYS = {
  // Of the place
  site: 'site',
  sessions: 'sessions/',
  gates: 'gates/',
  names: 'names/',
  videos: 'videos/',
  // Of each video, in its section
  now: 'now',
  whose: 'whose',
  people: 'people/',
  editions: 'editions/',
  contents: 'contents/',
  comments: 'comments/',
  presses: 'presses/',
  links: 'links/',
  films: 'films/',
  folder: 'folder',
} as const

export const encode = (value: unknown): Uint8Array =>
  new TextEncoder().encode(JSON.stringify(value))

/** What comes after a prefix in the keys that begin with it. */
export const idsIn = async (
  store: Pick<ReviewStore, 'list'>,
  prefix: string
): Promise<readonly string[]> =>
  (await store.list(prefix)).map((key) => key.slice(prefix.length))

/** Reads an entry that is JSON. Throws if it has another shape. */
export async function readEntry<Shape extends z.ZodType>(
  store: ReviewStore,
  key: string,
  shape: Shape
): Promise<{ value: z.output<Shape>; mark: string } | undefined> {
  const stored = await store.get(key)
  if (!stored) return undefined
  const value = readJson(new TextDecoder().decode(stored.value), key)
  return { value: readShape(shape, value, key), mark: stored.mark }
}

export { hashOf, randomKey } from '@/hash'
