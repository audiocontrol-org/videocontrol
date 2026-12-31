/** Shows a review on this computer, to whoever sits at it. */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { networkInterfaces } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  forOwnPage,
  ifThere,
  listenLocally,
  LOCAL,
  tailnetAddress,
  type Page,
} from '@videocontrol/command'
import { recordPressed } from '@videocontrol/project'
import { streamOf } from '@/bytes'
import { addComment, readComments } from '@/commentsFile'
import {
  answerAbove,
  askedOf,
  doorPage,
  inDoor,
  inVideo,
  isAbove,
  listShape,
} from '@/above'
import { NOTHING, say, type Files, type StoredFile } from '@/answers'
import {
  behind,
  createGate,
  type Gate,
  type Login,
  type ReviewPlace,
} from '@/gate'
import { DIRECTOR } from '@/drivers/director'
import { tailnetLogin } from '@/drivers/tailnet'
import { listenerOf } from '@/http'
import { findVideos, libraryOf, listVideos } from '@/library'
import { readSettings } from '@/files'
import { describe, type Described } from '@/review'
import { showScrap } from '@/showScrap'
import { takeStills } from '@/stills'
import { VIDEOS } from '@/videosHere'

/** What was built beside the command. */
const built =
  (part: string): Files =>
  (name) =>
    fileAt(fileURLToPath(new URL(`./${part}/${name}`, import.meta.url)))

export interface LocalPages {
  /** The files of the pages of a video. */
  page: Files
  /** Those of the page that lists the videos. */
  door: Files
}
const BUILT: LocalPages = { page: built('page'), door: built('door') }

/** Whoever sits at this computer. Nobody else can reach the server. */
const AT_THIS_COMPUTER: Login = { whoIs: async () => DIRECTOR }

async function* chunksOf(
  path: string,
  start = 0,
  end = Infinity
): AsyncGenerator<Uint8Array> {
  for await (const chunk of createReadStream(path, { start, end })) {
    if (!(chunk instanceof Uint8Array)) throw new Error(`${path} has no bytes`)
    yield chunk
  }
}

/** Undefined if there is no such file. */
export async function fileAt(path: string): Promise<StoredFile | undefined> {
  const found = await ifThere(stat(path))
  if (!found?.isFile()) return undefined
  return {
    size: found.size,
    read: (part) => streamOf(chunksOf(path, part?.first, part?.last)),
  }
}

/** Describes a review, and makes all the files that it names. */
export async function makeReview(folder: string): Promise<Described> {
  const described = await describe(folder)
  const { shown } = described
  if (shown) {
    await takeStills(folder, shown.version, shown.video, shown.times)
  }
  return described
}

/** Reads the review anew each time it is asked for, so it is never out of date. */
export function localPlace(folder: string, page: Files): ReviewPlace {
  let latest: Promise<Described> | undefined
  let reading: Promise<Described> | undefined
  let writing: Promise<unknown> = Promise.resolve()
  /** One after the other, or one of two would be lost. */
  const inTurn = <Result>(write: () => Promise<Result>): Promise<Result> => {
    const written = writing.then(write)
    writing = written.catch(() => undefined)
    return written
  }
  return {
    comments: () => readComments(folder),
    // They are in the review at once
    pressed: async () => [],
    takes: {
      async add(comment) {
        await inTurn(() => addComment(folder, comment))
        return 'kept'
      },
      showScrap: (id, isShown) => inTurn(() => showScrap(folder, id, isShown)),
      async record(pressed) {
        await recordPressed(folder, pressed, new Date().toISOString())
        return true
      },
    },
    async review() {
      // Two loads at the same moment share one reading, and its stills
      if (!reading) {
        reading = makeReview(folder).finally(() => (reading = undefined))
        latest = reading
      }
      return (await reading).review
    },
    async file(id, edition) {
      if (edition !== null) return undefined
      const { files } = await (latest ??= makeReview(folder))
      const path = files.get(id)
      return path === undefined ? undefined : fileAt(path)
    },
    page,
  }
}

/** Shows all videos of a folder, each below its name. */
export function localGate(
  library: string,
  login: Login,
  { page, door }: LocalPages = BUILT
): Gate {
  /** One for each video, because it keeps comments in their order. */
  const places = new Map<string, ReviewPlace>()
  const placeOf = (folder: string): ReviewPlace => {
    const place = places.get(folder) ?? localPlace(folder, page)
    places.set(folder, place)
    return place
  }
  let known: ReadonlyMap<string, string> = new Map()
  const look = async () => (known = await findVideos(library))
  return behind(login, async (request, me, from) => {
    const { pathname } = new URL(request.url)
    const wanted = inDoor(pathname)
    if (wanted !== undefined) return doorPage(door, wanted, request)
    if (isAbove(request, pathname)) {
      const videos = await listVideos(await look())
      if (videos.length > 0) return answerAbove(request, { me, videos }, door)
      return say(404, `There is no review in ${library} any more`)
    }
    const asked = askedOf(request)
    if (!asked) return say(404, NOTHING)
    if (asked instanceof Response) return asked
    const { name, rest } = asked
    // A player asks for many parts, and a new video is rare
    const folder = known.get(name) ?? (await look()).get(name)
    if (folder === undefined) return say(404, NOTHING)
    const gate = createGate({
      ...{ login: { whoIs: async () => me }, place: placeOf(folder) },
    })
    return gate(inVideo(request, rest), from)
  })
}

/**
 * The same for a folder each time. A browser keeps what was typed for an address,
 * and a port that changes is another address.
 */
const portOf = (folder: string): number =>
  20_000 +
  (createHash('sha256').update(resolve(folder)).digest().readUInt32BE() %
    20_000)

/** Whether this command is showing this video there already. */
async function isShownAt(origin: string, name: string): Promise<boolean> {
  try {
    const answer = await fetch(`${origin}${VIDEOS}`)
    const { videos } = listShape.parse(await answer.json())
    return videos.some((one) => one.name === name)
  } catch {
    // Nothing is there, or something else
    return false
  }
}

/**
 * Shows a video with all that lie beside it, or all videos in a folder, here or
 * in the tailnet.
 */
export async function openLocally(
  folder: string,
  { tailnet = false } = {}
): Promise<Page> {
  const at = tailnet ? tailnetAddress(networkInterfaces()) : undefined
  const own = resolve(folder)
  const library = await libraryOf(own)
  const videos = await findVideos(library)
  // Says how to begin
  if (videos.size === 0) await readSettings(own)
  const [name] = [...videos].find(([, one]) => one === own) ?? []
  // What is wrong with its files is said here, and not only on the page
  if (name !== undefined) await makeReview(own)
  const gate = localGate(
    library,
    at === undefined ? AT_THIS_COMPUTER : await tailnetLogin(at)
  )
  const port = portOf(library)
  const path = name === undefined ? '/' : `/${name}/`
  const usual = `http://${at ?? LOCAL}:${port}`
  if (await isShownAt(usual, name ?? [...videos.keys()][0]))
    throw new Error(
      `All videos of this folder are shown already, at ${usual}${path}. Open this address, or end the other command first`
    )
  const { origin, close } = await listenLocally(
    forOwnPage(listenerOf(gate)),
    at,
    port
  )
  return { url: `${origin}${path}`, close }
}
