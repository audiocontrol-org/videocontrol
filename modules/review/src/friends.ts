/**
 * One video for friends. Whoever has the link can watch it without logging in,
 * and gets nothing of the review.
 */
import { fileFrom, NOTHING, say, sendNamed, type Files } from '@/answers'
import type { Now } from '@/editions'
import { filmKey, linkAt, linkId, type Link } from '@/links'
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

const ENTITIES: Readonly<Record<string, string>> = {
  ...{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' },
}
const asText = (text: string): string =>
  text.replace(/[&<>"]/g, (one) => ENTITIES[one])

export interface ForFriends {
  store: ReviewStore
  /** The files that everybody can have. */
  door: Files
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
    /^\/watch\/([^/]*)(?:\/|(\/video\.mp4))?$/.exec(pathname) ?? []
  if (key === undefined || !['GET', 'HEAD'].includes(request.method)) {
    return undefined
  }

  /** A page with these words in it. */
  async function page(name: string, words: Omit<Notice, 'status'>) {
    const file = await door(name)
    if (!file) throw new Error(`${name} is missing`)
    const template = await new Response(file.read()).text()
    // At once, or a title could have a place for the line in it
    const text = template.replace(/\{\{(title|line)\}\}/g, (_, place) =>
      asText(place === 'title' ? words.title : words.line)
    )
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

  const id = await linkId(key)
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
    const film = fileInPieces(size, {
      store,
      keyOf: (piece) => filmKey(id, piece),
      mayGoOn: async () => !('status' in (await find())),
    })
    return sendNamed('video.mp4', film, FILE_TYPES, request)
  } catch {
    // Nobody is told what is wrong with the store
    return tell(AWAY)
  }
}
