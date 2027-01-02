/** Answers every request. It decides who may see what, wherever it runs. */
import { readShape, type Pressed } from '@videocontrol/project'
import { errorMessage } from '@videocontrol/video-core'
import { z } from 'zod'
import {
  bodyOf,
  HEADERS,
  LOG_IN_FIRST,
  NOTHING,
  refuseOthers,
  say,
  sendNamed,
  type StoredFile,
} from '@/answers'
import { keyShape, readSent } from '@/comments'
import { pressedOn, readPress } from '@/decisions'
import { PATHS } from '@/paths'
import { scenesOf, shotsOf } from '@/scenes'
import { isInBook, maySeeFile, reviewFor, scrapOf, shownIn } from '@/scraps'
import { commentsFor, isChoice, isOver, itemOf, versionIn } from '@/talk'
import { FILE_TYPES, PAGE_TYPES } from '@/types'
import type {
  Account,
  Comment,
  Pressing,
  Review,
  Sent,
  SentPress,
  Shown,
} from '@/view'

export interface Login {
  /**
   * Undefined if nobody is logged in. `from` is the address and the port that
   * the server itself has seen.
   */
  whoIs(request: Request, from: string): Promise<Account | undefined>
}

/** Keeps what people send. */
export interface Taking {
  /**
   * Keeps a comment, also if another one comes at the same moment. `edition` is
   * the one that its writer has seen. "taken": its key is that of another one.
   */
  add(
    comment: Omit<Comment, 'id' | 'waits'>,
    edition: string | null
  ): Promise<'kept' | 'too many' | 'taken'>
  /**
   * Lets a comment that waits through, or keeps it back. False if that is not
   * possible any more. Undefined where nothing is screened.
   */
  judge?(key: string, passes: boolean): Promise<boolean>
  /**
   * Keeps a scrap from others, or shares it. False if there is none. Undefined
   * where the scrapbook is only a copy.
   */
  keepScrap?(id: string, isKept: boolean): Promise<boolean>
  /** Keeps a decision. False if it was made already. Throws if it is refused. */
  record(pressed: Pressed, sent: SentPress, opens: string): Promise<boolean>
}

/** Where a review is kept. */
export interface ReviewPlace {
  /** Undefined if none is shown, or not this one. */
  review(edition?: string | null): Promise<Review | undefined>
  /** What the director has decided and the review does not show yet. */
  pressed(): Promise<readonly Pressing[]>
  comments(): Promise<readonly Comment[]>
  /** Undefined where nobody can write. */
  takes?: Taking
  /** A file that this edition of the review names. Undefined for all others. */
  file(id: string, edition: string | null): Promise<StoredFile | undefined>
  /** A file of the pages themselves. */
  page(name: string): Promise<StoredFile | undefined>
}

/** The addresses that show a page. All of them are the same file. */
export const PAGES: readonly string[] = [
  '/',
  ...PATHS.map((path) => `/${path}`),
]

const NONE = 'There is no review here at the moment'

async function shownTo(me: Account, place: ReviewPlace): Promise<Response> {
  const found = await place.review()
  if (!found) return say(404, NONE)
  const review = reviewFor(me, found)
  const talk = commentsFor(me, await place.comments(), review)
  const pressed = me.isDirector ? await place.pressed() : []
  const shown: Shown = { ...review, ...talk, pressed, me }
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
  const of = edition ?? null
  const file = !isFile
    ? await place.page(shown)
    : (await maySeeFile(me, shown, () => place.review(of)))
      ? await place.file(shown, of)
      : undefined
  return sendNamed(shown, file, isFile ? FILE_TYPES : PAGE_TYPES, request)
}

/** Whether the video shows a time. Those of comments are whole seconds. */
const shows = ({ video }: Review, moment: number): boolean =>
  video !== undefined && Math.floor(video.from) <= moment && moment <= video.to

/** Whether the review has what a comment is about, and offers its option. */
function isPossible(sent: Sent, review: Review): boolean {
  const { about, kind, option, moment } = sent
  // A page that was loaded before may show an earlier one
  if (sent.version !== versionIn(review)) return false
  switch (about.type) {
    case 'video':
      return !isChoice(sent) && (moment === undefined || shows(review, moment))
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
    case 'scrap':
      return !isChoice(sent) && isInBook(review, about)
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
  if (!review) return say(409, CHANGED)
  const { edition, ...comment } = sent
  // Words still count if a new one was published while somebody wrote them
  const seen =
    edition === review.edition || isChoice(sent)
      ? review
      : await place.review(edition)
  if (
    !seen ||
    edition !== seen.edition ||
    !isPossible(sent, reviewFor(me, seen))
  ) {
    return say(409, CHANGED)
  }
  const kept = await takes.add(
    {
      ...comment,
      at: new Date().toISOString(),
      by: { id: me.id, name: me.name, isDirector: me.isDirector },
    },
    edition
  )
  if (kept === 'too many') {
    return say(429, 'That was a lot in one hour. Send it again later')
  }
  if (kept === 'taken') return say(409, CHANGED)
  return talkFor(me, place, review)
}

const talkFor = async (
  me: Account,
  place: ReviewPlace,
  review: Review
): Promise<Response> =>
  Response.json(
    commentsFor(me, await place.comments(), reviewFor(me, review)),
    { headers: HEADERS }
  )

const judgedShape = z.strictObject({ key: keyShape, passes: z.boolean() })

/** Lets a comment through that was not, or keeps it back. */
async function takeJudgement(
  request: Request,
  { place, takes, me }: Writing
): Promise<Response> {
  if (!takes.judge) return say(405, 'Nothing is screened here')
  const sent = await bodyOf(request, (value) =>
    readShape(judgedShape, value, 'The decision')
  )
  if (sent instanceof Response) return sent
  const review = await place.review()
  if (!review || !(await takes.judge(sent.key, sent.passes))) {
    return say(409, CHANGED)
  }
  return talkFor(me, place, review)
}

const keptShape = z.strictObject({ scrap: z.string(), isKept: z.boolean() })

/** Keeps a scrap from others, or shares it with them. */
async function takeKeeping(
  request: Request,
  { place, takes, me }: Writing
): Promise<Response> {
  if (!takes.keepScrap) {
    return say(405, 'This can only be done on the computer of the director')
  }
  const sent = await bodyOf(request, (value) =>
    readShape(keptShape, value, 'The choice')
  )
  if (sent instanceof Response) return sent
  const review = await place.review()
  const scrap = review && scrapOf(review, sent.scrap)
  if (!scrap) return say(409, CHANGED)
  const where = shownIn(scrap)
  if (where !== undefined) return say(409, `Everybody sees this in ${where}`)
  if (!(await takes.keepScrap(sent.scrap, sent.isKept))) {
    return say(409, CHANGED)
  }
  return shownTo(me, place)
}

/** Records what the director pressed, and shows the review as it is then. */
async function takePress(
  request: Request,
  { place, takes, me }: Writing
): Promise<Response> {
  const sent = await bodyOf(request, readPress)
  if (sent instanceof Response) return sent
  const review = await place.review()
  const offered = review && pressedOn(review, sent)
  if (!offered) return say(409, CHANGED)
  if (!(await takes.record(offered.pressed, sent, offered.opens))) {
    return say(409, 'This was decided already. Load the page again')
  }
  return shownTo(me, place)
}

interface Address {
  isForDirector: boolean
  takeIt(request: Request, writing: Writing): Promise<Response>
}
const WRITING: ReadonlyMap<string, Address> = new Map([
  ['/comments', { isForDirector: false, takeIt: takeComment }],
  ['/decisions', { isForDirector: true, takeIt: takePress }],
  ['/scrapbook', { isForDirector: true, takeIt: takeKeeping }],
  ['/screened', { isForDirector: true, takeIt: takeJudgement }],
])

/** Where people write, as far as they may. */
export const WRITES: readonly string[] = [...WRITING.keys()]

/** Takes something from somebody who may write, and from the page only. */
async function take(
  request: Request,
  place: ReviewPlace,
  me: Account
): Promise<Response> {
  const { pathname } = new URL(request.url)
  const { takes } = place
  const address = WRITING.get(pathname)
  if (!takes || !address) return say(405, 'This can only be looked at')
  const refused = refuseOthers(request)
  if (refused) return refused
  if (!me.mayWrite) return say(403, 'You can look at this review, not write')
  if (address.isForDirector && !me.isDirector) {
    return say(403, 'Only the director can decide this')
  }
  return address.takeIt(request, { place, takes, me })
}

export type Gate = (request: Request, from: string) => Promise<Response>

/** Lets nobody through whom the login does not know. */
export function behind(
  login: Login,
  answer: (request: Request, me: Account, from: string) => Promise<Response>,
  /** What people may read about an error. */
  tell: (error: unknown) => string = errorMessage
): Gate {
  return async (request, from) => {
    let me: Account | undefined
    try {
      me = await login.whoIs(request, from)
    } catch {
      // Nobody gets in while it is not sure who they are
      return say(503, 'The login does not work at the moment')
    }
    if (!me) return say(401, LOG_IN_FIRST)
    try {
      return await answer(request, me, from)
    } catch (error) {
      return say(500, tell(error))
    }
  }
}

export const createGate = ({
  login,
  place,
  tell,
}: {
  login: Login
  place: ReviewPlace
  tell?: (error: unknown) => string
}): Gate =>
  behind(
    login,
    async (request, me) => {
      switch (request.method) {
        case 'GET':
        case 'HEAD':
          return answer(request, place, me)
        case 'POST':
          return take(request, place, me)
        default:
          return say(405, 'This can only be looked at')
      }
    },
    tell
  )
