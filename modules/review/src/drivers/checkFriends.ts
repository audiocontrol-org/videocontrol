/** Asks for a video as friends do, with a link and without one. */
import { must } from '@/drivers/finding'
import { filmKey, linkKey, pathOf, type Link } from '@/friends'
import { encode, hashOf, KEYS, randomKey, type ReviewStore } from '@/store'

export interface Asked {
  store: ReviewStore
  ask(path: string, init?: RequestInit, at?: string): Promise<Response>
}

const TITLE = 'A trial for friends'
const FILM = 'This is no video'

export interface Friend {
  /** Where the link leads. */
  page: string
  /** The title and the video are there, and nobody keeps or lists them. */
  getsTheVideo(): Promise<void>
  /** Neither with this link nor, if it is another one, with that. */
  getsNothing(page?: string, at?: string): Promise<void>
}

/** Gives the check a made-up video with a link, which are gone afterwards. */
export async function asFriend(
  { store, ask }: Asked,
  run: (friend: Friend) => Promise<void>
): Promise<void> {
  const key = randomKey()
  const id = await hashOf(key)
  const link: Link = { key, title: TITLE, version: null, size: FILM.length }
  const film = (page: string) => `${page}/video.mp4`
  const own = pathOf(key)
  try {
    const bytes = new TextEncoder().encode(FILM)
    await store.set(filmKey(id, 0), bytes, null)
    await store.set(linkKey(id), encode(link), null)
    await run({
      page: own,
      async getsTheVideo() {
        for (const [path, content] of [
          [own, TITLE],
          [film(own), FILM],
        ]) {
          const answer = await ask(path)
          must(answer.status === 200, `The link answered ${answer.status}`)
          must(
            (await answer.text()).includes(content),
            'The link shows something else'
          )
          for (const [name, value] of [
            ['cache-control', 'no-store'],
            ['x-robots-tag', 'noindex'],
            ['referrer-policy', 'no-referrer'],
          ])
            must(
              answer.headers.get(name) === value,
              `The link does not say ${value}`
            )
        }
      },
      async getsNothing(page = own, at) {
        for (const path of [page, film(page)])
          for (const method of ['GET', 'HEAD']) {
            const answer = await ask(path, { method }, at)
            const text = await answer.text()
            must(
              [401, 404, 503].includes(answer.status) &&
                !text.includes(TITLE) &&
                !text.includes(FILM),
              `A link that must not open anything answered ${answer.status}`
            )
          }
      },
    })
  } finally {
    await store.delete(linkKey(id))
    for (const piece of await store.list(`${KEYS.films}${id}/`))
      await store.delete(piece)
  }
}

export const checkFriends = (
  place: Asked & { earlier: readonly string[] }
): Promise<void> =>
  asFriend(place, async ({ page, getsTheVideo, getsNothing }) => {
    await getsTheVideo()
    const last = page.endsWith('0') ? '1' : '0'
    await getsNothing(`${page.slice(0, -1)}${last}`)
    await getsNothing(pathOf(randomKey()))
    for (const at of place.earlier) await getsNothing(page, at)
    const key = page.slice(pathOf('').length)
    await place.store.delete(linkKey(await hashOf(key)))
    await getsNothing()
  })
