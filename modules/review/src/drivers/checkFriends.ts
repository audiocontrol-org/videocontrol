/** Asks for a video as friends do, with a link and without one. */
import { must, otherThan } from '@/drivers/finding'
import { FILM_PICTURE, FILM as VIDEO, pathOf } from '@/links'
import { endLink, shareFilm } from '@/share'
import { randomKey, type ReviewStore } from '@/store'
import { withFile } from '@/inNewFolder'

export interface Asked {
  store: ReviewStore
  ask(path: string, init?: RequestInit, at?: string): Promise<Response>
}

const TITLE = 'A trial for friends'
/** Stands for the video and for its picture. */
const FILM = 'This is no video'

export interface Friend {
  key: string
  /** What the link opens: a page, a video and its picture. */
  paths: readonly string[]
  getsTheVideo(): Promise<void>
  /** Neither with this link nor, if it is another one, with that. */
  getsNothing(key?: string, at?: string): Promise<void>
}

/** Gives the check a made-up video with a link, which are gone afterwards. */
export async function asFriend(
  { store, ask }: Asked,
  run: (friend: Friend) => Promise<void>
): Promise<void> {
  const key = await withFile(new TextEncoder().encode(FILM), (path) =>
    shareFilm(store, { path, picture: path, title: TITLE, version: null })
  )
  const pathsOf = (of: string) => [
    pathOf(of),
    ...[VIDEO, FILM_PICTURE].map((file) => `${pathOf(of)}/${file}`),
  ]
  try {
    await run({
      ...{ key, paths: pathsOf(key) },
      async getsTheVideo() {
        for (const [index, path] of pathsOf(key).entries()) {
          const answer = await ask(path)
          must(answer.status === 200, `The link answered ${answer.status}`)
          must(
            (await answer.text()).includes(index === 0 ? TITLE : FILM),
            'The link shows something else'
          )
          for (const [name, value] of [
            ['x-robots-tag', 'noindex'],
            ['referrer-policy', 'no-referrer'],
          ])
            must(
              answer.headers.get(name) === value,
              `The link does not say ${value}`
            )
        }
      },
      async getsNothing(of = key, at) {
        const ways: readonly RequestInit[] = [
          {},
          { method: 'HEAD' },
          { headers: { range: 'bytes=0-9' } },
        ]
        for (const path of pathsOf(of))
          for (const way of ways) {
            const answer = await ask(path, way, at)
            const text = await answer.text()
            must(
              [401, 404, 503].includes(answer.status) &&
                !text.includes(TITLE) &&
                !text.includes(FILM.slice(0, 10)),
              `A link that must not open anything answered ${answer.status}`
            )
          }
      },
    })
  } finally {
    await endLink(store, key)
  }
}

export const checkFriends = (
  place: Asked & { earlier: readonly string[] }
): Promise<void> =>
  asFriend(place, async ({ key, getsTheVideo, getsNothing }) => {
    await getsTheVideo()
    await getsNothing(otherThan(key))
    await getsNothing(randomKey())
    for (const at of place.earlier) await getsNothing(key, at)
    await endLink(place.store, key)
    await getsNothing()
  })
