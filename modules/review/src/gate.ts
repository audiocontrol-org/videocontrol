/** Answers every request. It decides who may see what, wherever it runs. */
import type { Pressed } from '@videocontrol/project'
import { errorMessage } from '@videocontrol/video-core'
import {
  bodyOf,
  HEADERS,
  NOTHING,
  refuseOthers,
  say,
  send,
  type StoredFile,
} from '@/answers'
import { readSent } from '@/comments'
import { pressedOn, readPress } from '@/decisions'
import { scenesOf, shotsOf } from '@/scenes'
import { commentsFor, isChoice, isOver, itemOf } from '@/talk'
import { endingOf, FILE_TYPES, PAGE_TYPES } from '@/types'
import type { Account, Comment, Review, Sent, Shown } from '@/view'

export interface Login {
  /**
   * Undefined if nobody is logged in. `from` is the address and the port that
   * the server itself has seen.
   */
  whoIs(request: Request, from: string): Promise<Account | undefined>
}

/** Keeps what people send. */
export interface Taking {
  /** Keeps a comment, also if another one comes at the same moment. */
  add(comment: Omit<Comment, 'id'>): Promise<void>
  /** Writes a decision into the record. Throws if it is refused. */
  record(pressed: Pressed): Promise<void>
}

/** Where a review is kept. */
export interface ReviewPlace {
  /** Undefined if none is shown. */
  review(): Promise<Review | undefined>
  comments(): Promise<readonly Comment[]>
  /** Undefined where nobody can write. */
  takes?: Taking
  /** A file that this edition of the review names. Undefined for all others. */
  file(id: string, edition: string | null): Promise<StoredFile | undefined>
  /** A file of the pages themselves. */
  page(name: string): Promise<StoredFile | undefined>
}

function typeOf(name: string, types: Readonly<Record<string, string>>): string {
  const ending = endingOf(name)
  if (Object.hasOwn(types, ending)) return types[ending]
  throw new Error(`${name} is not a kind of file that belongs here`)
}

/** The addresses that show a page. All of them are the same file. */
export const PAGES: readonly string[] = [
  ...['/', '/foundations', '/archive', '/responses'],
]

const NONE = 'There is no review here at the moment'

async function shownTo(me: Account, place: ReviewPlace): Promise<Response> {
  const review = await place.review()
  if (!review) return say(404, NONE)
  const talk = commentsFor(me, await place.comments(), review.rounds)
  const shown: Shown = { ...review, ...talk, me }
  return Response.json(shown, { headers: HEADERS })
}

async function answer(
  request: Request,
  place: ReviewPlace,
  me: Account
): Promise<Response> {
  const path = decodeURIComponent(new URL(request.url).pathname)
  if (path === '/review.json') return shownTo(me, place)
  const [, kind, edition, name] =
    /^\/(page|file)\/(?:([^/]+)\/)?([^/]+)$/.exec(path) ?? []
  const isFile = kind === 'file'
  const shown = PAGES.includes(path) ? 'index.html' : name
  if (shown === undefined || (!isFile && edition !== undefined)) {
    return say(404, NOTHING)
  }
  const file = await (isFile
    ? place.file(shown, edition ?? null)
    : place.page(shown))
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
      const item = itemOf(review.rounds, about)
      if (!item || isOver(about, review.rounds)) return false
      if (isChoice(sent) && item.decision?.decided) return false
      if (kind === 'neither') return item.options.length > 0
      return option === null || item.options.some(({ name }) => name === option)
    }
  }
}

const CHANGED =
  'The review has changed since this page was loaded. Load it again'

interface Writing {
  place: ReviewPlace
  takes: Taking
  me: Account
}

/** Keeps what somebody has written, if it fits the review. */
async function takeComment(
  request: Request,
  { place, takes, me }: Writing
): Promise<Response> {
  const sent = await bodyOf(request, readSent)
  if (sent instanceof Response) return sent
  const review = await place.review()
  if (!review || !isPossible(sent, review)) return say(409, CHANGED)
  await takes.add({
    ...sent,
    at: new Date().toISOString(),
    by: { id: me.id, name: me.name, isDirector: me.isDirector },
  })
  const talk = commentsFor(me, await place.comments(), review.rounds)
  return Response.json(talk, { headers: HEADERS })
}

/** Records what the director pressed, and shows the review as it is then. */
async function takePress(
  request: Request,
  { place, takes, me }: Writing
): Promise<Response> {
  if (!me.isDirector) return say(403, 'Only the director can decide this')
  const sent = await bodyOf(request, readPress)
  if (sent instanceof Response) return sent
  const review = await place.review()
  const pressed = review && pressedOn(review, sent)
  if (!pressed) return say(409, CHANGED)
  await takes.record(pressed)
  return shownTo(me, place)
}

/** Takes something from somebody who may write, and from the page only. */
async function take(
  request: Request,
  place: ReviewPlace,
  me: Account
): Promise<Response> {
  const { pathname } = new URL(request.url)
  const takeIt = { '/comments': takeComment, '/decisions': takePress }
  const { takes } = place
  if (!takes || (pathname !== '/comments' && pathname !== '/decisions')) {
    return say(405, 'This can only be looked at')
  }
  const refused = refuseOthers(request)
  if (refused) return refused
  if (!me.mayWrite) return say(403, 'You can look at this review, not write')
  return takeIt[pathname](request, { place, takes, me })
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
