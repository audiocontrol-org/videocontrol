/**
 * What people wrote in a section belongs to one video, which is known by its
 * title. The next one with the same name must not begin with words about it.
 */
import { z } from 'zod'
import { atOnce } from '@/atOnce'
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
 * Makes the section belong to this video. Removes what was written about another
 * one, and throws if its project does not have all of that yet.
 */
export async function belongTo(
  store: ReviewStore,
  title: string
): Promise<void> {
  const before = await readEntry(store, KEYS.whose, whoseShape)
  if (before?.value.title === title) return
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
    const written = [
      ...(await store.list(KEYS.comments)),
      ...(await store.list(KEYS.presses)),
    ]
    await atOnce(written, (key) => store.delete(key))
  }
  await store.set(KEYS.whose, encode({ title }), before?.mark ?? null)
}
