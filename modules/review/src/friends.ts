/**
 * One video for friends. Whoever has the link can watch it without logging in,
 * and gets nothing of the review.
 */
import { z } from 'zod'
import {
  fileFrom,
  NOTHING,
  say,
  sendNamed,
  wholeOf,
  type StoredFile,
} from '@/answers'
import { streamOf } from '@/bytes'
import { PIECE, type Now } from '@/editions'
import { hashOf, KEYS, readEntry, type ReviewStore } from '@/store'
import { piecesOf } from '@/stored'
import { FILE_TYPES, PAGE_TYPES } from '@/types'

const linkShape = z.strictObject({
  /** Ends the address. Kept, so that the same link can be told again. */
  key: z.string(),
  title: z.string(),
  /** Null if something made up is tried. */
  version: z.string().nullable(),
  size: z.int().nonnegative(),
})
export type Link = z.output<typeof linkShape>

/** Both are found by the hash of the key. */
export const linkKey = (id: string): string => `${KEYS.links}${id}`
export const filmKey = (id: string, piece: number): string =>
  `${KEYS.films}${id}/${piece}`

export const pathOf = (key: string): string => `/watch/${key}`

const linkAt = async (
  store: ReviewStore,
  id: string
): Promise<Link | undefined> =>
  (await readEntry(store, linkKey(id), linkShape))?.value

/** The link that friends have. Undefined if there is none. */
export async function linkIn(store: ReviewStore): Promise<Link | undefined> {
  for (const key of await store.list(KEYS.links)) {
    const link = await linkAt(store, key.slice(KEYS.links.length))
    if (link && link.version !== null) return link
  }
  return undefined
}

interface Notice {
  status: number
  title: string
  line: string
}
const ENDED: Notice = {
  status: 404,
  title: 'This link has ended',
  line: 'The person who sent it to you can give you a new one.',
}
const AWAY: Notice = {
  status: 503,
  title: 'The video cannot be shown right now',
  line: 'Try it again in a few minutes.',
}

const ENTITIES: Readonly<Record<string, string>> = {
  ...{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' },
}
const asText = (text: string): string =>
  text.replace(/[&<>"]/g, (one) => ENTITIES[one])

export interface ForFriends {
  store: ReviewStore
  /** The files that everybody can have. */
  door(name: string): Promise<StoredFile | undefined>
  /** What holds now. Undefined if another gate has taken over. */
  presentNow(): Promise<Now | undefined>
}

/** Undefined for all that is not about a link for friends. */
export async function answerFriends(
  request: Request,
  { store, door, presentNow }: ForFriends
): Promise<Response | undefined> {
  const { pathname } = new URL(request.url)
  const [, key, inFilm] =
    /^\/watch\/([^/]*)(\/video\.mp4)?$/.exec(pathname) ?? []
  if (key === undefined || !['GET', 'HEAD'].includes(request.method)) {
    return undefined
  }

  /** A page with these words in it. */
  async function page(name: string, words: Omit<Notice, 'status'>) {
    const file = await door(name)
    if (!file) throw new Error(`${name} is missing`)
    const text = (await new Response(file.read()).text())
      .replaceAll('{{title}}', () => asText(words.title))
      .replaceAll('{{line}}', () => asText(words.line))
    return fileFrom(new TextEncoder().encode(text))
  }
  const tell = async (notice: Notice): Promise<Response> =>
    inFilm === undefined
      ? sendNamed(
          'notice.html',
          await page('notice.html', notice),
          PAGE_TYPES,
          request,
          notice.status
        )
      : say(notice.status, notice === ENDED ? NOTHING : notice.title)

  const id = await hashOf(key)
  async function find(): Promise<Link | Notice> {
    const [now, link] = await Promise.all([presentNow(), linkAt(store, id)])
    if (!now) return AWAY
    return now.edition === null || !link ? ENDED : link
  }
  try {
    const found = await find()
    if ('status' in found) return await tell(found)
    const { title, size } = found
    if (inFilm === undefined) {
      const shown = await page('watch.html', { title, line: '' })
      return sendNamed('watch.html', shown, PAGE_TYPES, request)
    }
    const film: StoredFile = {
      ...{ size, piece: PIECE },
      read: (part = wholeOf(size)) =>
        streamOf(
          piecesOf(part, {
            store,
            keyOf: (piece) => filmKey(id, piece),
            mayGoOn: async () => !('status' in (await find())),
          })
        ),
    }
    return sendNamed('video.mp4', film, FILE_TYPES, request)
  } catch {
    // Nobody is told what is wrong with the store
    return tell(AWAY)
  }
}
