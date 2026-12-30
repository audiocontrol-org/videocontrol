/**
 * Stands before a review that is online. A stranger gets the door, which is a
 * page to log in, and nothing else.
 */
import { z } from 'zod'
import { readShape } from '@videocontrol/project'
import {
  bodyOf,
  HEADERS,
  NOTHING,
  refuseOthers,
  say,
  send,
  type StoredFile,
} from '@/answers'
import { readNow, type Now } from '@/editions'
import { createGate, PAGES, type Gate } from '@/gate'
import type { LoginService, Proven } from '@/login'
import { admit, type Invitation } from '@/people'
import { begin, end, personOf } from '@/session'
import type { ReviewStore } from '@/store'
import { isOpen, storedPlace } from '@/stored'
import { endingOf, PAGE_TYPES } from '@/types'
import type { Account } from '@/view'

type Files = (name: string) => Promise<StoredFile | undefined>

export interface OnlineSite {
  store: ReviewStore
  service: LoginService
  /** The id of this gate. It answers only while the store names it. */
  gate: string
  /** The files of the pages, for people who are in. */
  page: Files
  /** The files of the page to log in, for everybody. */
  door: Files
}

const NOT_NOW = 'The login does not work at the moment'

const loginShape = z.strictObject({ proof: z.string() })

const accountOf = ({ name, isDirector, account }: Invitation): Account => ({
  // Two services could give out the same id
  id: `${account?.issuer}:${account?.id}`,
  ...{ name, isDirector, mayWrite: false, isLoggedIn: true },
})

const isPage = ({ method, url }: Request): boolean =>
  method === 'GET' && PAGES.includes(new URL(url).pathname)

const answerWith = (cookie: string): Response =>
  new Response(null, { headers: { ...HEADERS, 'Set-Cookie': cookie } })

/** Asks the service who somebody is, and the list whether they may come in. */
async function enter(
  request: Request,
  { store, service }: OnlineSite
): Promise<Response> {
  const sent = await bodyOf(request, (value) =>
    readShape(loginShape, value, 'The login')
  )
  if (sent instanceof Response) return sent
  const proven: Proven | undefined = await service.prove(sent.proof)
  if (!proven) return say(401, 'The login was not confirmed')
  const invitation = await admit(store, proven)
  return invitation === undefined
    ? Response.json(
        { notInvited: proven.email },
        { status: 403, headers: HEADERS }
      )
    : answerWith(await begin(store, invitation))
}

export function createOnlineGate(site: OnlineSite): Gate {
  const { store, service, gate, page, door } = site

  async function doorFile(
    name: string,
    request: Request,
    status = 200
  ): Promise<Response> {
    const file = await door(name)
    const type = PAGE_TYPES[endingOf(name)]
    return file && type !== undefined
      ? send(type, file, request, status)
      : say(404, NOTHING)
  }

  /** What a stranger can do. Undefined for everything else. */
  async function answerAnybody(
    request: Request,
    isPresent: boolean
  ): Promise<Response | undefined> {
    const { pathname } = new URL(request.url)
    if (request.method === 'GET') {
      if (pathname === '/ways.json') {
        const { ways, proofIn } = service
        return isPresent
          ? Response.json({ ways, proofIn }, { headers: HEADERS })
          : say(503, NOT_NOW)
      }
      if (service.paths.includes(pathname)) return service.answer(request)
    }
    if (request.method !== 'POST') return undefined
    if (pathname !== '/login' && pathname !== '/logout') return undefined
    const refused = refuseOthers(request)
    if (refused) return refused
    if (pathname === '/logout') return answerWith(await end(store, request))
    return isPresent ? enter(request, site) : say(503, NOT_NOW)
  }

  /** Whether an answer that began can go on. */
  async function mayGoOn(request: Request, edition: string): Promise<boolean> {
    const [now, person] = await Promise.all([
      readNow(store),
      personOf(store, request),
    ])
    return person !== undefined && now?.gate === gate && isOpen(now, edition)
  }

  async function answer(request: Request, from: string): Promise<Response> {
    const { pathname } = new URL(request.url)
    const [, inDoor] = /^\/door\/([^/]+)$/.exec(pathname) ?? []
    // Without the store, so that the door can say that something is wrong
    if (inDoor !== undefined) return doorFile(inDoor, request)
    const [found, person] = await Promise.all([
      readNow(store),
      personOf(store, request),
    ])
    const now: Now | undefined = found?.gate === gate ? found : undefined
    const forAnybody = await answerAnybody(request, now !== undefined)
    if (forAnybody) return forAnybody
    if (!now || !person) {
      return isPage(request)
        ? doorFile('index.html', request, 401)
        : say(401, 'Log in first')
    }
    const place = storedPlace({
      ...{ store, now, page },
      mayGoOn: (edition) => mayGoOn(request, edition),
    })
    const login = { whoIs: async () => accountOf(person) }
    return createGate({ login, place })(request, from)
  }

  return async (request, from) => {
    try {
      return await answer(request, from)
    } catch {
      // Neither the store nor the login service tells a stranger what is wrong
      return isPage(request)
        ? doorFile('index.html', request, 503)
        : say(503, NOT_NOW)
    }
  }
}
