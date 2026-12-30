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
  now: 'now',
  people: 'people/',
  sessions: 'sessions/',
  editions: 'editions/',
  gates: 'gates/',
} as const

export const encode = (value: unknown): Uint8Array =>
  new TextEncoder().encode(JSON.stringify(value))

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

const hex = (bytes: Uint8Array): string =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')

/** Something that nobody can guess. */
export const randomKey = (): string =>
  hex(crypto.getRandomValues(new Uint8Array(32)))

export const hashOf = async (text: string): Promise<string> =>
  hex(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    )
  )
