/** Shows a review on this computer, to whoever sits at it. */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { networkInterfaces } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  forOwnPage,
  ifThere,
  listenLocally,
  tailnetAddress,
  type Page,
} from '@videocontrol/command'
import { recordPressed } from '@videocontrol/project'
import { streamOf } from '@/bytes'
import { addComment, readComments } from '@/commentsFile'
import type { StoredFile } from '@/answers'
import { createGate, type Login, type ReviewPlace } from '@/gate'
import { DIRECTOR } from '@/drivers/director'
import { tailnetLogin } from '@/drivers/tailnet'
import { listenerOf } from '@/http'
import { describe, type Described } from '@/review'
import { takeStills } from '@/stills'

/** The pages as they were built, beside the built command. */
const PAGES = fileURLToPath(new URL('./page/', import.meta.url))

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
export function localPlace(folder: string, pages = PAGES): ReviewPlace {
  let latest: Promise<Described> | undefined
  let reading: Promise<Described> | undefined
  let writing: Promise<unknown> = Promise.resolve()
  return {
    comments: () => readComments(folder),
    // They are in the review at once
    pressed: async () => [],
    takes: {
      async add(comment) {
        // One after the other, or one of two would be lost
        const written = writing.then(() => addComment(folder, comment))
        writing = written.catch(() => undefined)
        await written
        return 'kept'
      },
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
    page: (name) => fileAt(join(pages, name)),
  }
}

/**
 * The same for a video each time. A browser keeps what was typed for an address,
 * and a port that changes is another address.
 */
const portOf = (folder: string): number =>
  20_000 +
  (createHash('sha256').update(resolve(folder)).digest().readUInt32BE() %
    20_000)

/** Starts the review of the video in a folder, here or in the tailnet. */
export async function openLocally(
  folder: string,
  { tailnet = false } = {}
): Promise<Page> {
  const at = tailnet ? tailnetAddress(networkInterfaces()) : undefined
  const place = localPlace(folder)
  // What is wrong with the files is said here, and not only on the page
  await place.review()
  const gate = createGate({
    login: at === undefined ? AT_THIS_COMPUTER : await tailnetLogin(at),
    place,
  })
  const { origin, close } = await listenLocally(
    forOwnPage(listenerOf(gate)),
    at,
    portOf(folder)
  )
  return { url: `${origin}/`, close }
}
