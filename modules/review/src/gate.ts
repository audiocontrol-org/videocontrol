/** Answers every request. It decides who may see what, wherever it runs. */
import { errorMessage } from '@videocontrol/video-core'
import type { Review } from '@/view'

/** Who sends a request, as far as a login service vouches for it. */
export interface Account {
  readonly name: string
  readonly isDirector: boolean
}

export interface Login {
  /** Undefined if nobody is logged in. */
  whoIs(request: Request): Promise<Account | undefined>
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
  /** A file that the review names. Undefined for all others. */
  file(id: string): Promise<StoredFile | undefined>
  /** A file of the pages themselves. */
  page(name: string): Promise<StoredFile | undefined>
}

const TYPES: Readonly<Record<string, string>> = {
  ...{ html: 'text/html', js: 'text/javascript', css: 'text/css' },
  ...{ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' },
  ...{ webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' },
  ...{ avif: 'image/avif', woff2: 'font/woff2', mp4: 'video/mp4' },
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

function typeOf(name: string): string {
  const type = TYPES[name.slice(name.lastIndexOf('.') + 1)]
  if (type === undefined) {
    throw new Error(
      `The page cannot show ${name}. It shows pictures such as .png, .jpg and .webp`
    )
  }
  return type.startsWith('text/') ? `${type}; charset=utf-8` : type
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

function send(name: string, file: StoredFile, request: Request): Response {
  const headers = new Headers({
    ...HEADERS,
    'Content-Type': typeOf(name),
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

/** The addresses that show a page. All of them are the same file. */
const PAGES: readonly string[] = ['/', '/foundations']

async function answer(request: Request, place: ReviewPlace): Promise<Response> {
  const path = decodeURIComponent(new URL(request.url).pathname)
  if (path === '/review.json') {
    return Response.json(await place.review(), { headers: HEADERS })
  }
  const [, kind, name] = /^\/(page|file)\/([^/]+)$/.exec(path) ?? []
  const shown = PAGES.includes(path) ? 'index.html' : name
  const file =
    shown === undefined
      ? undefined
      : await (kind === 'file' ? place.file(shown) : place.page(shown))
  return shown !== undefined && file
    ? send(shown, file, request)
    : say(404, 'There is nothing here')
}

export function createGate({
  login,
  place,
}: {
  login: Login
  place: ReviewPlace
}): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      if (!(await login.whoIs(request))) return say(401, 'Log in first')
    } catch {
      // Nobody gets in while it is not sure who they are
      return say(503, 'The login does not work at the moment')
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return say(405, 'This can only be looked at')
    }
    try {
      return await answer(request, place)
    } catch (error) {
      return say(500, errorMessage(error))
    }
  }
}
