/**
 * What people wrote in a section belongs to one video, which is known by its
 * title. The next one with the same name must not begin with words about it.
 */
import { z } from 'zod'
import { clearAll } from '@/clear'
import { encode, KEYS, readEntry, type ReviewStore } from '@/store'
import { commentsIn, isUnfetched, pressesIn } from '@/written'

const whoseShape = z.strictObject({ title: z.string() })

/** Undefined if no video was ever shown. */
export const titleAt = async (
  store: ReviewStore
): Promise<string | undefined> =>
  (await readEntry(store, KEYS.whose, whoseShape))?.value.title

/** What to say if an address belongs to another video. Undefined if it does not. */
export const otherVideo = (
  { address }: { address: string },
  there: string | undefined,
  title: string
): string | undefined =>
  there === undefined || there === title
    ? undefined
    : `${address} is for "${there}", and this is "${title}"`

/**
 * Makes the section belong to this video. Removes who was invited to another one
 * and what was written about it, and throws if its project does not have all of
 * that yet. Returns the title of the other one if somebody was invited to it.
 */
export async function belongTo(
  store: ReviewStore,
  title: string
): Promise<string | undefined> {
  const before = await readEntry(store, KEYS.whose, whoseShape)
  if (before?.value.title === title) return undefined
  let left: string | undefined
  if (before) {
    const comments = (await commentsIn(store)).found
    const presses = (await pressesIn(store)).found
    if (
      comments.some(({ value }) => isUnfetched(value)) ||
      presses.some(({ value }) => value.state === 'waiting')
    ) {
      throw new Error(
        `Not all that people wrote about "${before.value.title}" was fetched. Run "videocontrol-review comments" in the folder of that video first, or choose another name for this one`
      )
    }
    if ((await store.list(KEYS.people)).length > 0) left = before.value.title
    for (const prefix of [KEYS.people, KEYS.comments, KEYS.presses])
      await clearAll(store, prefix)
  }
  await store.set(KEYS.whose, encode({ title }), before?.mark ?? null)
  return left
}
