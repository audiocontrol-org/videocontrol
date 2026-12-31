/** Which videos a place has. */
import { errorMessage } from '@videocontrol/video-core'
import { readNow } from '@/editions'
import { isNoAnswer } from '@/patiently'
import { sectionOf } from '@/section'
import { encode, idsIn, KEYS, type ReviewStore } from '@/store'
import { titleAt } from '@/whose'

/** Also those that are not shown at the moment. */
export const namesIn = (store: ReviewStore): Promise<readonly string[]> =>
  idsIn(store, KEYS.names)

/**
 * Does the same for each video, and returns what is not undefined. A broken one
 * is in nobody's way, unless there is nothing else.
 */
export async function forEach<Value>(
  store: ReviewStore,
  run: (name: string) => Promise<Value | undefined>
): Promise<readonly Value[]> {
  const done = await Promise.allSettled((await namesIn(store)).map(run))
  const values = done.flatMap((one) =>
    one.status === 'fulfilled' && one.value !== undefined ? [one.value] : []
  )
  const broken = done.find((one) => one.status === 'rejected')
  if (broken && values.length === 0) throw broken.reason
  return values
}

/** Listing the videos themselves would list each piece of each of them. */
export const addName = async (
  store: ReviewStore,
  name: string
): Promise<void> => {
  await store.set(`${KEYS.names}${name}`, encode({}), null)
}

export interface ShownVideo {
  name: string
  title: string
  edition: string
}

/** Undefined if it is not shown. */
export async function videoIn(
  store: ReviewStore,
  name: string
): Promise<ShownVideo | undefined> {
  const section = sectionOf(store, name)
  const [now, title] = await Promise.all([readNow(section), titleAt(section)])
  if (!now || now.edition === null) return undefined
  if (title === undefined) throw new Error(`"${name}" has no title`)
  return { name, title, edition: now.edition }
}

export const byTitle = <Video extends { title: string }>(
  videos: readonly Video[]
): readonly Video[] =>
  [...videos].sort((a, b) => a.title.localeCompare(b.title))

/** Those that are shown, by their titles. Throws if one cannot be read. */
export async function videosIn(
  store: ReviewStore
): Promise<readonly ShownVideo[]> {
  const names = await namesIn(store)
  const videos = await Promise.all(
    names.map(async (name) => {
      try {
        return await videoIn(store, name)
      } catch (cause) {
        if (isNoAnswer(cause)) throw cause
        throw new Error(
          `"${name}" cannot be read at this place. Perhaps a newer version of this package published it: ${errorMessage(cause)}`,
          { cause }
        )
      }
    })
  )
  return byTitle(videos.flatMap((one) => one ?? []))
}
