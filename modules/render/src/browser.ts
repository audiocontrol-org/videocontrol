/** Draws the pictures of an animation in a browser, for Node. */
import { resolve } from 'node:path'
import { checkPicture } from '@videocontrol/animation'
import { toError } from '@videocontrol/video-core'
import type { Page } from 'playwright'
import { timeText } from '@/clock'
import { createCloser, type Closer } from '@/closer'
import { launchBrowser } from '@/launch'
import { within } from '@/limit'
import type { Outcome, AnimationInfo } from '@/page/exportPage'
import { keptPictures, makerOf, openKept } from '@/kept'
import { EXPORT_PAGE, startServer, type AnimationServer } from '@/server'
import { thrownParts, type Thrown } from '@/thrown'
import { startUploads, type Uploads } from '@/uploads'

const BYTES_PER_PIXEL = 4

/**
 * How long each step of opening and each picture may take, in milliseconds. It
 * is far more than an animation needs, and only ends what would never end.
 */
const LONGEST_STEP = 120_000

export interface OpenOptions {
  /** Closes the source at any time. Whatever waits for it then fails. */
  stop?: AbortSignal
  limit?: number
  /** A folder where pictures are kept, so that none is laid twice. */
  keep?: string
}

export interface FrameSource {
  readonly animation: AnimationInfo
  /** Where the animation really is. Its files are relative to this folder. */
  readonly animationFile: string
  /** All that the animation is made of: its modules and the files it lists. */
  ownFiles(): string[]
  /** What draws, such as the name of the graphics chip. */
  readonly renderer: string
  /**
   * The RGBA bytes of a picture, row by row from the top. After an error in the
   * animation the source is closed, and every later call fails with that error. It
   * starts with the number and the time of the picture.
   */
  frame(n: number): Promise<Buffer>
  close(): Promise<void>
}

/** A page and all that serves it. */
interface Drawing {
  page: Page
  server: AnimationServer
  uploads: Uploads
  closer: Closer
  limit: number
}

/** Throws an error of the page, with its place in the animation's own code. */
async function fail(thrown: Thrown, server: AnimationServer): Promise<never> {
  const { message, place } = await server.explain({
    ...thrown,
    problemsBefore: 0,
  })
  throw new Error(place === undefined ? message : `${message}\nat ${place}`)
}

async function resultOf<Result>(
  outcome: Outcome<Result>,
  server: AnimationServer
): Promise<Result> {
  return outcome.ok ? outcome.result : fail(outcome.error, server)
}

/** Remembers the first error in the page that no call of Node's would see. */
function watchErrors(page: Page, server: AnimationServer): () => Promise<void> {
  let first: Error | undefined
  page.on('pageerror', (error) => (first ??= error))
  return async () => {
    if (first) await fail(thrownParts(first), server)
  }
}

function createSource(
  { page, server, uploads, closer, limit }: Drawing,
  animation: AnimationInfo,
  renderer: string,
  throwIfFailed: () => Promise<void>
): FrameSource {
  const bytes = animation.width * animation.height * BYTES_PER_PIXEL
  let failure: Error | undefined

  async function draw(n: number): Promise<Buffer> {
    if (failure) throw failure
    await throwIfFailed()
    const url = uploads.expect(bytes)
    const outcome = await page.evaluate(
      ([frame, to]) => window.videocontrol.send(frame, to),
      [n, url] as const
    )
    await resultOf(outcome, server)
    // An error outside of drawing, such as in a timer of the animation
    await throwIfFailed()
    return uploads.take(url)
  }

  return {
    animation,
    animationFile: server.animationFile,
    ownFiles: server.ownFiles,
    renderer,
    async frame(n) {
      checkPicture(animation, n)
      try {
        return await within(limit, 'Not finished', draw(n))
      } catch (error) {
        // Says which picture failed, with a time for "frame --at"
        const at = `Picture ${n} (${timeText(n, animation)} s)`
        failure ??= new Error(`${at}: ${toError(error).message}`, {
          cause: error,
        })
        await closer.abandon()
        throw failure
      }
    },
    close() {
      failure ??= new Error('The pictures of this animation are closed')
      return closer.close()
    },
  }
}

/** Opens an animation in a browser of its own. Close it after use. */
export async function openFrames(
  animationFile: string,
  { stop, limit = LONGEST_STEP, keep }: OpenOptions = {}
): Promise<FrameSource> {
  const closer = createCloser()

  async function opened<Thing extends { close(): Promise<void> }>(
    failure: string,
    opening: Promise<Thing>
  ): Promise<Thing> {
    // Also closes what is ready only after its limit
    const ready = opening.then((thing) => {
      closer.add(() => thing.close())
      return thing
    })
    const thing = await within(limit, failure, ready)
    stop?.throwIfAborted()
    return thing
  }

  stop?.addEventListener('abort', closer.abandon, { once: true })
  closer.add(async () => stop?.removeEventListener('abort', closer.abandon))
  try {
    stop?.throwIfAborted()
    const kept = keep === undefined ? undefined : await openKept(keep)
    const server = await opened(
      'The server of the animation was not started',
      startServer(resolve(animationFile), {
        ...EXPORT_PAGE,
        createPlugin: kept && (() => keptPictures(kept)),
      })
    )
    const uploads = await opened(
      'The server for the pictures was not started',
      startUploads(server.origin)
    )
    const browser = await opened('The browser was not started', launchBrowser())
    // Closed with the browser. A browser that stands still would not close it
    const page = await within(
      limit,
      'The browser opened no page',
      browser.newPage()
    )
    const throwIfFailed = watchErrors(page, server)
    await within(
      limit,
      'The page for the animation was not opened',
      // The limit is ours
      page.goto(server.pageUrl, { timeout: 0 })
    )
    await throwIfFailed()
    const loaded = await within(
      limit,
      'The code of the animation was not loaded',
      page.evaluate(() => window.videocontrol.load())
    )
    const animation = await resultOf(loaded, server)
    server.allowFiles(animation.files)
    const maker =
      kept && (await makerOf(server, animation.files, browser.version()))
    const begun = await within(
      limit,
      'The animation had not loaded its files and finished create()',
      page.evaluate((words) => window.videocontrol.open(words), maker)
    )
    const renderer = await resultOf(begun, server)
    const drawing = { page, server, uploads, closer, limit }
    return createSource(drawing, animation, renderer, throwIfFailed)
  } catch (error) {
    await closer.abandon()
    throw error
  }
}
