/**
 * Lets the commands use the store that only the gate can reach. Whoever has the
 * key can do everything with the review. The gate knows only its hash, so what
 * is deployed holds no secret.
 */
import { z } from 'zod'
import { HEADERS, say } from '@/answers'
import { noAnswer } from '@/patiently'
import { hashOf, type ReviewStore } from '@/store'

export const STORE_PATH = '/store'
const GATE = 'X-Review-Gate'
const MARK = 'X-Review-Mark'

/** Whether the commands of the director sent this. */
export async function knowsKey(
  { headers }: Request,
  keyHash: string
): Promise<boolean> {
  const sent = headers.get('authorization') ?? ''
  const [, given] = /^Bearer ([0-9a-f]{64})$/.exec(sent) ?? []
  return given !== undefined && (await hashOf(given)) === keyHash
}

/** Undefined for all other requests, and without the key. */
export const answerStore =
  ({
    store,
    keyHash,
    gate,
  }: {
    store: ReviewStore
    keyHash: string
    gate: string
  }) =>
  async (request: Request): Promise<Response | undefined> => {
    const { pathname, searchParams } = new URL(request.url)
    if (pathname !== STORE_PATH) return undefined
    if (!(await knowsKey(request, keyHash))) return undefined
    const headers = new Headers({ ...HEADERS, [GATE]: gate })
    const done = (status: number) => new Response(null, { status, headers })
    const key = searchParams.get('key')
    try {
      switch (request.method) {
        case 'GET': {
          if (key === null) {
            const keys = await store.list(searchParams.get('prefix') ?? '')
            return Response.json(keys, { headers })
          }
          const stored = await store.get(key)
          if (!stored) return done(204)
          headers.set(MARK, encodeURIComponent(stored.mark))
          headers.set('Content-Type', 'application/octet-stream')
          return new Response(new Uint8Array(stored.value), { headers })
        }
        case 'PUT': {
          if (key === null) return done(400)
          const value = new Uint8Array(await request.arrayBuffer())
          const isSet = await store.set(key, value, searchParams.get('mark'))
          return done(isSet ? 204 : 409)
        }
        case 'DELETE':
          if (key === null) return done(400)
          await store.delete(key)
          return done(204)
        default:
          return done(405)
      }
    } catch {
      return say(503, 'The store did not answer')
    }
  }

const silent = ({ status }: Response): Error =>
  noAnswer(`The store did not answer (${status})`)

/** A request that the gate takes for one of the director's commands. */
export const requestWith = (
  key: string,
  address: string,
  init: RequestInit = {}
): Request =>
  new Request(address, {
    ...init,
    redirect: 'manual',
    headers: { Authorization: `Bearer ${key}` },
  })

export interface RemoteStore extends ReviewStore {
  /** The id of the gate that answers. Undefined if none knows the key. */
  gateThere(): Promise<string | undefined>
}

/** The same store, from the computer of the director. */
export function storeAt({
  address,
  key: secret,
  ask,
}: {
  address: string
  key: string
  ask(request: Request): Promise<Response>
}): RemoteStore {
  const send = (
    asked: Record<string, string>,
    init: RequestInit = {}
  ): Promise<Response> =>
    ask(
      requestWith(
        secret,
        `${address}${STORE_PATH}?${new URLSearchParams(asked)}`,
        init
      )
    )
  async function use(
    asked: Record<string, string>,
    init?: RequestInit
  ): Promise<Response> {
    const answer = await send(asked, init)
    if (answer.ok || answer.status === 409) return answer
    if (answer.status === 401) {
      throw new Error(`The review at ${address} does not know the key`)
    }
    throw silent(answer)
  }
  return {
    async gateThere() {
      const answer = await send({ prefix: 'nothing' })
      await answer.body?.cancel()
      if (answer.status >= 500) throw silent(answer)
      return answer.headers.get(GATE) ?? undefined
    },
    async get(key) {
      const answer = await use({ key })
      if (answer.status === 204) return undefined
      const mark = answer.headers.get(MARK)
      if (mark === null) throw new Error(`The store gave no mark for ${key}`)
      return {
        value: new Uint8Array(await answer.arrayBuffer()),
        mark: decodeURIComponent(mark),
      }
    },
    async set(key, value, mark) {
      const answer = await use(
        { key, ...(mark === null ? {} : { mark }) },
        { method: 'PUT', body: new Uint8Array(value) }
      )
      return answer.status !== 409
    },
    async list(prefix) {
      return z.array(z.string()).parse(await (await use({ prefix })).json())
    },
    async delete(key) {
      await use({ key }, { method: 'DELETE' })
    },
  }
}
