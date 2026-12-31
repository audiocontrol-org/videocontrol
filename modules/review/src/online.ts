/**
 * Stands before a review that is online. A stranger gets the door, which is a
 * page to log in, and with the link for friends one video. Nothing else.
 */
import { z } from 'zod'
import { readShape } from '@videocontrol/project'
import {
  bodyOf,
  HEADERS,
  LOG_IN_FIRST,
  refuseOthers,
  say,
  sendNamed,
  type StoredFile,
} from '@/answers'
import { readNow, type Now } from '@/editions'
import { answerFriends } from '@/friends'
import { createGate, PAGES, type Gate } from '@/gate'
import type { LoginService, Proven } from '@/login'
import { admit, type Invitation } from '@/people'
import { begin, end, personOf } from '@/session'
import type { ReviewStore } from '@/store'
import { isOpen, storedPlace } from '@/stored'
import { PAGE_TYPES } from '@/types'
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

function accountOf(
  { name, isDirector, account }: Invitation,
  mayWrite: boolean
): Account {
  if (!account) throw new Error('Nobody has logged in with this invitation')
  return {
    // Two services could give out the same id
    id: `${account.issuer}:${account.id}`,
    ...{ name, isDirector, mayWrite, isLoggedIn: true },
  }
}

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

  const doorFile = async (name: string, request: Request, status = 200) =>
    sendNamed(name, await door(name), PAGE_TYPES, request, status)

  /** What holds now. Undefined if another gate has taken over. */
  async function presentNow(): Promise<Now | undefined> {
    const now = await readNow(store)
    return now?.gate === gate ? now : undefined
  }

  /** What somebody may see now. Undefined for a stranger. */
  async function seenBy(
    request: Request
  ): Promise<{ now: Now; person: Invitation } | undefined> {
    const [now, person] = await Promise.all([
      presentNow(),
      personOf(store, request),
    ])
    return now && person && { now, person }
  }

  /**
   * What a stranger can do. Undefined for everything else. It does not look at
   * the session, so that one that cannot be read keeps nobody out.
   */
  async function answerAnybody(
    request: Request
  ): Promise<Response | undefined> {
    const { pathname } = new URL(request.url)
    if (request.method === 'GET') {
      const isWays = pathname === '/ways.json'
      if (!isWays && !service.paths.includes(pathname)) return undefined
      if (!(await presentNow())) return say(503, NOT_NOW)
      const { ways, proofIn } = service
      return isWays
        ? Response.json({ ways, proofIn }, { headers: HEADERS })
        : service.answer(request)
    }
    if (request.method !== 'POST') return undefined
    if (pathname !== '/login' && pathname !== '/logout') return undefined
    const refused = refuseOthers(request)
    if (refused) return refused
    if (pathname === '/logout') return answerWith(await end(store, request))
    return (await presentNow()) ? enter(request, site) : say(503, NOT_NOW)
  }

  async function answer(request: Request, from: string): Promise<Response> {
    const { pathname } = new URL(request.url)
    const [, inDoor] = /^\/door\/([^/]+)$/.exec(pathname) ?? []
    // Without the store, so that the door can say that something is wrong
    if (inDoor !== undefined) return doorFile(inDoor, request)
    const forFriends = await answerFriends(request, { store, door, presentNow })
    if (forFriends) return forFriends
    const forAnybody = await answerAnybody(request)
    if (forAnybody) return forAnybody
    const seen = await seenBy(request)
    if (!seen) {
      return isPage(request)
        ? doorFile('index.html', request, 401)
        : say(401, LOG_IN_FIRST)
    }
    const { now, person } = seen
    const place = storedPlace({
      ...{ store, now, page },
      mayGoOn: async (edition) => {
        const still = await seenBy(request)
        return still !== undefined && isOpen(still.now, edition)
      },
    })
    const login = { whoIs: async () => accountOf(person, now.takesComments) }
    const tell = () => 'The review cannot be shown at the moment'
    return createGate({ login, place, tell })(request, from)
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
