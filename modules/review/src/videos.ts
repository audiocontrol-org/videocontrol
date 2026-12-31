/** Which videos a place has. */
import { readNow } from '@/editions'
import { sectionOf } from '@/section'
import { encode, KEYS, type ReviewStore } from '@/store'
import { titleAt } from '@/whose'

/** Also those that are not shown at the moment. */
export const namesIn = async (store: ReviewStore): Promise<readonly string[]> =>
  (await store.list(KEYS.names)).map((key) => key.slice(KEYS.names.length))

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

/** Those that are shown, by their titles. */
export async function videosIn(
  store: ReviewStore
): Promise<readonly ShownVideo[]> {
  const videos = await Promise.all(
    (await namesIn(store)).map(async (name) => {
      const section = sectionOf(store, name)
      const [now, title] = await Promise.all([
        readNow(section),
        titleAt(section),
      ])
      if (!now || now.edition === null) return []
      if (title === undefined) throw new Error(`"${name}" has no title`)
      return [{ name, title, edition: now.edition }]
    })
  )
  return videos.flat().sort((a, b) => a.title.localeCompare(b.title))
}
