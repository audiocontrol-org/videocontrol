/** Answers every request. It decides who may see what, wherever it runs. */
import { errorMessage } from '@videocontrol/video-core'
import { readSent } from '@/comments'
import { scenesOf, shotsOf } from '@/scenes'
import { commentsFor, isChoice } from '@/talk'
import { endingOf, FILE_TYPES, PAGE_TYPES } from '@/types'
import type { Account, Comment, Review, Sent, Shown, Talk } from '@/view'

export interface Login {
  /**
   * Undefined if nobody is logged in. `from` is the address and the port that
   * the server itself has seen.
   */
  whoIs(request: Request, from: string): Promise<Account | undefined>
}

/** The first and the last byte of a part of a file. */
export interface Part {
  first: number
  last: number
}

export interface StoredFile {
  readonly size: number
  read(part?: Part): ReadableStream<Uint8Array>
}

/** Where a review is kept. */
export interface ReviewPlace {
  review(): Promise<Review>
  comments(): Promise<readonly Comment[]>
  /** Keeps a comment, also if another one comes at the same moment. */
  add(comment: Omit<Comment, 'id'>): Promise<void>
  /** A file that the review names. Undefined for all others. */
  file(id: string): Promise<StoredFile | undefined>
  /** A file of the pages themselves. */
  page(name: string): Promise<StoredFile | undefined>
}

/** Everything is private, and a page of the review loads nothing from elsewhere. */
const HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy':
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

const say = (status: number, text: string): Response =>
  new Response(text, {
    status,
    headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
  })

function typeOf(name: string, types: Readonly<Record<string, string>>): string {
  const ending = endingOf(name)
  if (Object.hasOwn(types, ending)) return types[ending]
  throw new Error(`${name} is not a kind of file that belongs here`)
}

/**
 * The part that a player asks for. Undefined for the whole file, which is also
 * the answer to what is written in another way. Null if there is no such part.
 */
export function partOf(
  header: string | null,
  size: number
): Part | null | undefined {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(header ?? '') ?? []
  if (from === undefined || to === undefined || from + to === '') {
    return undefined
  }
  const end = size - 1
  const part =
    from === ''
      ? { first: Math.max(0, size - Number(to)), last: end }
      : {
          first: Number(from),
          last: to === '' ? end : Math.min(Number(to), end),
        }
  return part.first > part.last ? null : part
}

function send(type: string, file: StoredFile, request: Request): Response {
  const headers = new Headers({
    ...HEADERS,
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
  })
  const part = partOf(request.headers.get('range'), file.size)
  if (part === null) {
    headers.set('Content-Range', `bytes */${file.size}`)
    return new Response(null, { status: 416, headers })
  }
  const { first, last } = part ?? { first: 0, last: file.size - 1 }
  headers.set('Content-Length', String(last - first + 1))
  if (part) headers.set('Content-Range', `bytes ${first}-${last}/${file.size}`)
  return new Response(request.method === 'HEAD' ? null : file.read(part), {
    status: part ? 206 : 200,
    headers,
  })
}

const NOTHING = 'There is nothing here'

/** The addresses that show a page. All of them are the same file. */
const PAGES: readonly string[] = ['/', '/foundations']

async function answer(
  request: Request,
  place: ReviewPlace,
  me: Account
): Promise<Response> {
  const path = decodeURIComponent(new URL(request.url).pathname)
  if (path === '/review.json') {
    const shown: Shown = {
      ...(await place.review()),
      ...commentsFor(me, await place.comments()),
      me,
    }
    return Response.json(shown, { headers: HEADERS })
  }
  const [, kind, name] = /^\/(page|file)\/([^/]+)$/.exec(path) ?? []
  const isFile = kind === 'file'
  const shown = PAGES.includes(path) ? 'index.html' : name
  if (shown === undefined) return say(404, NOTHING)
  const file = await (isFile ? place.file(shown) : place.page(shown))
  return file
    ? send(typeOf(shown, isFile ? FILE_TYPES : PAGE_TYPES), file, request)
    : say(404, NOTHING)
}

/** Whether the review has what a comment is about, and offers its option. */
function isPossible(sent: Sent, review: Review): boolean {
  const { about, kind, option } = sent
  // A page that was loaded before may show an earlier one
  if (sent.version !== (review.video?.version ?? null)) return false
  switch (about.type) {
    case 'video':
      return !isChoice(sent)
    case 'scene':
      return (
        !isChoice(sent) &&
        scenesOf(review).some(({ name }) => name === about.scene)
      )
    case 'shot':
      return (
        !isChoice(sent) &&
        shotsOf(review).some(({ name }) => name === about.shot)
      )
    case 'item': {
      const item = review.rounds
        .find(({ number }) => number === about.round)
        ?.items.find(({ id }) => id === about.item)
      if (!item) return false
      if (kind === 'neither') return item.options.length > 0
      return option === null || item.options.some(({ name }) => name === option)
    }
  }
}

/** Keeps what somebody has written, if they may and if it fits the review. */
async function take(
  request: Request,
  place: ReviewPlace,
  me: Account
): Promise<Response> {
  const { origin, pathname } = new URL(request.url)
  if (pathname !== '/comments') return say(405, 'This can only be looked at')
  if (request.headers.get('origin') !== origin) {
    return say(403, 'Only the page of the review can send this')
  }
  if (!me.mayWrite) return say(403, 'You can look at this review, not write')
  let sent: Sent
  try {
    sent = readSent(await request.json())
  } catch (error) {
    return say(400, errorMessage(error))
  }
  const review = await place.review()
  if (!isPossible(sent, review)) {
    return say(
      409,
      'The review has changed since this page was loaded. Load it again'
    )
  }
  await place.add({
    ...sent,
    at: new Date().toISOString(),
    by: { id: me.id, name: me.name, isDirector: me.isDirector },
  })
  const talk: Talk = commentsFor(me, await place.comments())
  return Response.json(talk, { headers: HEADERS })
}

export type Gate = (request: Request, from: string) => Promise<Response>

export function createGate({
  login,
  place,
}: {
  login: Login
  place: ReviewPlace
}): Gate {
  return async (request, from) => {
    let me: Account | undefined
    try {
      me = await login.whoIs(request, from)
    } catch {
      // Nobody gets in while it is not sure who they are
      return say(503, 'The login does not work at the moment')
    }
    if (!me) return say(401, 'Log in first')
    try {
      switch (request.method) {
        case 'GET':
        case 'HEAD':
          return await answer(request, place, me)
        case 'POST':
          return await take(request, place, me)
        default:
          return say(405, 'This can only be looked at')
      }
    } catch (error) {
      return say(500, errorMessage(error))
    }
  }
}
