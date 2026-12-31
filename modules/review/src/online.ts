/**
 * Stands before the reviews that are online at one place, each below the name of
 * its video. A stranger gets the door, which is a page to log in, and with a
 * link for friends one video. Nothing else. Somebody who is not invited to a
 * video gets the same, also where there is no such video.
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
  type Files,
} from '@/answers'
import { splitPath } from '@/address'
import { readNow, type Now } from '@/editions'
import { answerFriends, type Present } from '@/friends'
import { createGate, PAGES, type Gate } from '@/gate'
import type { LoginService, Proven } from '@/login'
import { admit, type Invitation } from '@/people'
import { isName, isTrial, sectionOf } from '@/section'
import { begin, end, personIn, sessionOf, type Seats } from '@/session'
import { readSite } from '@/site'
import type { ReviewStore } from '@/store'
import { isOpen, storedPlace } from '@/stored'
import { PAGE_TYPES } from '@/types'
import { byTitle, forEach, videoIn } from '@/videos'
import { VIDEOS, type VideoHere } from '@/videosHere'
import type { Account } from '@/view'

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

function accountFor(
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

const answerWith = (cookie: string): Response =>
  new Response(null, { headers: { ...HEADERS, 'Set-Cookie': cookie } })

const leadTo = (path: string): Response =>
  new Response(null, { status: 302, headers: { ...HEADERS, Location: path } })

/** All videos that somebody is invited to. */
async function seatsFor(store: ReviewStore, proven: Proven): Promise<Seats> {
  const found = await forEach(store, async (name) => {
    const seat = await admit(sectionOf(store, name), proven)
    return seat === undefined ? undefined : ([name, seat] as const)
  })
  return Object.fromEntries(found)
}

/** Asks the service who somebody is, and the lists whether they may come in. */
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
  const seats = await seatsFor(store, proven)
  // Strangers cannot fill the store
  return Object.keys(seats).length === 0
    ? Response.json(
        { notInvited: proven.email },
        { status: 403, headers: HEADERS }
      )
    : answerWith(await begin(store, proven, seats))
}

/** The same request to a video as if it were alone. */
const inVideo = (request: Request, rest: string): Request => {
  const { origin, search } = new URL(request.url)
  return new Request(`${origin}${rest}${search}`, request)
}

export function createOnlineGate(site: OnlineSite): Gate {
  const { store, service, gate, page, door } = site

  const doorFile = async (name: string, request: Request, status = 200) =>
    sendNamed(name, await door(name), PAGE_TYPES, request, status)

  /** What holds here. Undefined if another gate has taken over. */
  async function siteNow() {
    const now = await readSite(store)
    return now?.gate === gate ? now : undefined
  }

  /**
   * What holds for a video. Undefined while nothing can be shown: a gate that is
   * being tried knows only what was made up, and later all but that.
   */
  async function presentIn(name: string): Promise<Present | undefined> {
    const [place, now] = await Promise.all([
      siteNow(),
      readNow(sectionOf(store, name)),
    ])
    if (!place) return undefined
    if (isTrial(name) !== place.isOpen) return { now }
    return place.isOpen ? { now: undefined } : undefined
  }

  /** What somebody may see now of a video. Undefined for a stranger. */
  async function seenBy(
    request: Request,
    name: string
  ): Promise<{ now: Now; person: Invitation } | undefined> {
    const [place, session, [read]] = await Promise.all([
      siteNow(),
      sessionOf(store, request),
      Promise.allSettled([readNow(sectionOf(store, name))]),
    ])
    if (!place || !session || isTrial(name) === place.isOpen) return undefined
    try {
      if (read.status === 'rejected') throw read.reason
      const now = read.value
      if (!now || now.edition === null) return undefined
      const person = await personIn(store, session, name)
      return person && { now, person }
    } catch (error) {
      // Nobody else hears that there is something, and that it is broken
      if (Object.hasOwn(session.value.seats, name)) throw error
      return undefined
    }
  }

  /** The videos that somebody can open. None for a stranger. */
  async function videosFor(request: Request): Promise<readonly VideoHere[]> {
    const [place, session] = await Promise.all([
      siteNow(),
      sessionOf(store, request),
    ])
    if (!place?.isOpen || !session) return []
    const videos = await forEach(store, async (name) => {
      const video = await videoIn(store, name)
      if (!video || !(await personIn(store, session, name))) return undefined
      return { name, title: video.title }
    })
    return byTitle(videos)
  }

  /** What everybody gets who may not see what is there, if anything is. */
  const refuse = (request: Request, isPage: boolean, status = 401) =>
    isPage && request.method === 'GET'
      ? doorFile('index.html', request, status)
      : say(status, status === 401 ? LOG_IN_FIRST : NOT_NOW)

  /** How to log in, and for the one who has: as whom. */
  async function waysFor(request: Request): Promise<Response> {
    if (!(await siteNow())?.isOpen) return say(503, NOT_NOW)
    // One that cannot be read keeps nobody from logging in anew
    const session = await sessionOf(store, request).catch(() => undefined)
    const { ways, proofIn } = service
    return Response.json(
      { ways, proofIn, as: session?.value.proven.email },
      { headers: HEADERS }
    )
  }

  /** What a stranger can do. Undefined for everything else. */
  async function answerAnybody(
    request: Request
  ): Promise<Response | undefined> {
    const { pathname } = new URL(request.url)
    if (request.method === 'GET') {
      if (pathname === '/ways.json') return waysFor(request)
      if (!service.paths.includes(pathname)) return undefined
      return (await siteNow()) ? service.answer(request) : say(503, NOT_NOW)
    }
    if (request.method !== 'POST') return undefined
    if (pathname !== '/login' && pathname !== '/logout') return undefined
    const refused = refuseOthers(request)
    if (refused) return refused
    if (pathname === '/logout') return answerWith(await end(store, request))
    return (await siteNow()) ? enter(request, site) : say(503, NOT_NOW)
  }

  /** Where no video is named: the list of those that somebody can open. */
  async function answerAbove(
    request: Request,
    pathname: string
  ): Promise<Response> {
    const isList = pathname === VIDEOS
    const isRead = request.method === 'GET' || request.method === 'HEAD'
    if (!isRead || (!isList && pathname !== '/')) return refuse(request, false)
    const videos = await videosFor(request)
    if (videos.length === 0) return refuse(request, !isList)
    if (isList) return Response.json(videos, { headers: HEADERS })
    return videos.length === 1
      ? leadTo(`/${videos[0].name}/`)
      : doorFile('videos.html', request)
  }

  async function answer(request: Request, from: string): Promise<Response> {
    const { pathname, search } = new URL(request.url)
    const [, inDoor] = /^\/door\/([^/]+)$/.exec(pathname) ?? []
    // Without the store, so that the door can say that something is wrong
    if (inDoor !== undefined) return doorFile(inDoor, request)
    const forAnybody = await answerAnybody(request)
    if (forAnybody) return forAnybody

    const asked = splitPath(pathname)
    if (!asked || !isName(asked.name)) return answerAbove(request, pathname)
    const { name, rest } = asked
    // The same for every name, so that it does not tell which one is there
    if (rest === '') return leadTo(`/${name}/${search}`)
    const section = sectionOf(store, name)
    const own = inVideo(request, rest)
    const present = () => presentIn(name)
    const forFriends = await answerFriends(own, {
      ...{ store: section, door, present },
    })
    if (forFriends) return forFriends
    const seen = await seenBy(request, name)
    if (!seen) return refuse(request, PAGES.includes(rest))
    const { now, person } = seen
    const place = storedPlace({
      ...{ store: section, now, page },
      mayGoOn: async (edition) => {
        const still = await seenBy(request, name)
        return still !== undefined && isOpen(still.now, edition)
      },
    })
    const login = { whoIs: async () => accountFor(person, now.takesComments) }
    const tell = () => 'The review cannot be shown at the moment'
    return createGate({ login, place, tell })(own, from)
  }

  return async (request, from) => {
    try {
      return await answer(request, from)
    } catch {
      // Neither the store nor the login service tells a stranger what is wrong
      const { pathname } = new URL(request.url)
      const page = splitPath(pathname)?.rest ?? pathname
      return refuse(request, PAGES.includes(page), 503)
    }
  }
}
