/**
 * One video for friends. Whoever has the link can watch it without logging in,
 * and gets nothing of the review.
 */
import { fileFrom, NOTHING, say, sendNamed, type Files } from '@/answers'
import type { Now } from '@/editions'
import {
  FILM,
  FILM_PICTURE,
  filmKey,
  filmPictureKey,
  linkAt,
  linkId,
  type Link,
} from '@/links'
import type { ReviewStore } from '@/store'
import { fileInPieces } from '@/stored'
import { FILE_TYPES, PAGE_TYPES } from '@/types'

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

/** What a page has a place for. */
type Word = 'title' | 'line' | 'film' | 'picture'

const ENTITIES: Readonly<Record<string, string>> = {
  ...{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' },
}
const asText = (text: string): string =>
  text.replace(/[&<>"]/g, (one) => ENTITIES[one])

/** What holds for a video. Undefined in the place of it if nothing can be shown. */
export interface Present {
  /** Undefined if there is no such video. */
  now: Now | undefined
}

export interface ForFriends {
  /** The section of the video that is asked for. */
  store: ReviewStore
  /** The files that everybody can have. */
  door: Files
  present(): Promise<Present | undefined>
}

/** Undefined for all that is not about a link for friends. */
export async function answerFriends(
  request: Request,
  { store, door, present }: ForFriends
): Promise<Response | undefined> {
  const { pathname } = new URL(request.url)
  const [, key, file = ''] =
    /^\/watch\/([^/]*)(?:\/([^/]*))?$/.exec(pathname) ?? []
  if (
    key === undefined ||
    !['', FILM, FILM_PICTURE].includes(file) ||
    !['GET', 'HEAD'].includes(request.method)
  ) {
    return undefined
  }

  /** A page with these words in it. */
  async function page(name: string, words: Partial<Record<Word, string>>) {
    const file = await door(name)
    if (!file) throw new Error(`${name} is missing`)
    const template = await new Response(file.read()).text()
    // At once, or a title could have a place for the line in it
    const text = template.replace(
      /\{\{(title|line|film|picture)\}\}/g,
      (_, word: Word) => asText(words[word] ?? '')
    )
    return fileFrom(new TextEncoder().encode(text))
  }
  const tell = async (notice: Notice): Promise<Response> =>
    file === ''
      ? sendNamed(
          'notice.html',
          await page('notice.html', notice),
          PAGE_TYPES,
          request,
          notice.status
        )
      : say(notice.status, notice === ENDED ? NOTHING : notice.title)

  const id = await linkId(key)
  async function find(): Promise<Link | Notice> {
    const [there, link] = await Promise.all([present(), linkAt(store, id)])
    if (!there) return AWAY
    return there.now?.edition == null || !link ? ENDED : link
  }
  try {
    const found = await find()
    if ('status' in found) return await tell(found)
    const { title, size, picture, at } = found
    if (file === '') {
      const own = { picture: picture === undefined ? undefined : FILM_PICTURE }
      const shown = await page('watch.html', { title, ...(at ?? own) })
      return sendNamed('watch.html', shown, PAGE_TYPES, request)
    }
    // The page has said where they are
    if (at) return say(404, NOTHING)
    const [length, keyOf] =
      file === FILM ? [size, filmKey] : [picture, filmPictureKey]
    if (length === undefined) return say(404, NOTHING)
    const stored = fileInPieces(length, {
      store,
      keyOf: (piece) => keyOf(id, piece),
      mayGoOn: async () => !('status' in (await find())),
    })
    return sendNamed(file, stored, FILE_TYPES, request)
  } catch {
    // Nobody is told what is wrong with the store
    return tell(AWAY)
  }
}
