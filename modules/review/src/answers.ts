/** How every answer looks, wherever the gate runs. */
import { errorMessage } from '@videocontrol/video-core'
import { endingOf } from '@/types'

/** The first and the last byte of a part of a file. */
export interface Part {
  first: number
  last: number
}

export interface StoredFile {
  readonly size: number
  /** If it is kept in pieces, the size of one. */
  readonly piece?: number
  read(part?: Part): ReadableStream<Uint8Array>
}

/** Finds a file by its name. */
export type Files = (name: string) => Promise<StoredFile | undefined>

/** A file that is in memory as a whole. */
export const fileFrom = (bytes: Uint8Array): StoredFile => ({
  size: bytes.length,
  read: ({ first, last } = { first: 0, last: bytes.length - 1 }) =>
    new Blob([new Uint8Array(bytes.subarray(first, last + 1))]).stream(),
})

/** Everything is private, and a page of the review loads nothing from elsewhere. */
export const HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy':
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
}

const POLICY = 'Content-Security-Policy'

/** Lets a page load pictures, films and sounds from one more address. */
export function loadingFrom(response: Response, files: string): Response {
  const own = response.headers.get(POLICY)
  if (own === null) return response
  const headers = new Headers(response.headers)
  const both = `'self' ${files}`
  headers.set(POLICY, `${own}; img-src ${both}; media-src ${both}`)
  const { status, statusText } = response
  return new Response(response.body, { status, statusText, headers })
}

export const say = (status: number, text: string): Response =>
  new Response(text, {
    status,
    headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
  })

/** What everybody hears who is not in. */
export const LOG_IN_FIRST = 'Log in first'

export const NOTHING = 'There is nothing here'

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

/** Ends with the piece in which it begins. The player then asks for more. */
const within = ({ first, last }: Part, piece: number): Part => ({
  first,
  last: Math.min(last, (Math.floor(first / piece) + 1) * piece - 1),
})

export const wholeOf = (size: number): Part => ({ first: 0, last: size - 1 })

/** Sends a file by its name, which has to be one of these kinds. */
export function sendNamed(
  name: string,
  file: StoredFile | undefined,
  types: Readonly<Record<string, string>>,
  request: Request,
  status = 200
): Response {
  if (!file) return say(404, NOTHING)
  const ending = endingOf(name)
  if (Object.hasOwn(types, ending)) {
    return send(types[ending], file, request, status)
  }
  throw new Error(`${name} is not a kind of file that belongs here`)
}

function send(
  type: string,
  file: StoredFile,
  request: Request,
  status: number
): Response {
  const headers = new Headers({
    ...HEADERS,
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
  })
  // Only what was asked for comes in parts, not a page in its place
  const range = status === 200 ? request.headers.get('range') : null
  const asked = partOf(range, file.size)
  if (asked === null) {
    headers.set('Content-Range', `bytes */${file.size}`)
    return new Response(null, { status: 416, headers })
  }
  const part = asked && file.piece ? within(asked, file.piece) : asked
  const { first, last } = part ?? wholeOf(file.size)
  headers.set('Content-Length', String(last - first + 1))
  if (part) headers.set('Content-Range', `bytes ${first}-${last}/${file.size}`)
  return new Response(request.method === 'HEAD' ? null : file.read(part), {
    status: part ? 206 : status,
    headers,
  })
}

/** Reads what was sent, or says what is wrong with it. */
export async function bodyOf<Body extends object>(
  request: Request,
  read: (value: unknown) => Body
): Promise<Body | Response> {
  try {
    return read(await request.json())
  } catch (error) {
    return say(400, errorMessage(error))
  }
}

/** Refuses what the page of another website sends. */
export const refuseOthers = (request: Request): Response | undefined =>
  request.headers.get('origin') === new URL(request.url).origin
    ? undefined
    : say(403, 'Only the page of the review can send this')
