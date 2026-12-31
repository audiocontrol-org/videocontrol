/** What holds for a whole place, with all of its videos. */
import { z } from 'zod'
import { atOnce } from '@/atOnce'
import { numberedEntry } from '@/numbered'
import { KEYS, type ReviewStore } from '@/store'

const siteShape = z.strictObject({
  /** Goes up with each change. */
  number: z.int().positive(),
  /** The only gate that may answer. */
  gate: z.string(),
  /** False while that gate is tried: then it knows only what was made up. */
  isOpen: z.boolean(),
})
export type Site = z.output<typeof siteShape>

/** Undefined if no gate was ever tried there. */
export const {
  read: readSite,
  change: changeSite,
  enforce,
} = numberedEntry(KEYS.site, siteShape)

/** Shows none of the videos any more, and logs everybody out. */
export async function closeSite(store: ReviewStore): Promise<void> {
  await enforce(store, ({ gate }) => ({ gate, isOpen: false }))
  const sessions = await store.list(KEYS.sessions)
  await atOnce(sessions, (key) => store.delete(key))
}
