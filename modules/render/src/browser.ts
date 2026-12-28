/** Draws the pictures of a scene in a browser, for Node. */
import { resolve } from 'node:path'
import { checkPicture } from '@videocontrol/scene'
import { toError } from '@videocontrol/video-core'
import type { Page } from 'playwright'
import { timeText } from '@/clock'
import { createCloser, type Closer } from '@/closer'
import { launchBrowser } from '@/launch'
import { within } from '@/limit'
import type { Outcome, SceneInfo } from '@/page/exportPage'
import { EXPORT_PAGE, startServer, type SceneServer } from '@/server'
import { thrownParts, type Thrown } from '@/thrown'
import { startUploads, type Uploads } from '@/uploads'

const BYTES_PER_PIXEL = 4

/**
 * How long each step of opening and each picture may take, in milliseconds. It
 * is far more than a scene needs, and only ends what would never end.
 */
const LONGEST_STEP = 120_000

export interface OpenOptions {
  /** Closes the source at any time. Whatever waits for it then fails. */
  stop?: AbortSignal
  limit?: number
}

export interface FrameSource {
  readonly scene: SceneInfo
  /** Where the scene really is. Its files are relative to this folder. */
  readonly sceneFile: string
  /** All that the scene is made of: its modules and the files it lists. */
  ownFiles(): string[]
  /** What draws, such as the name of the graphics chip. */
  readonly renderer: string
  /**
   * The RGBA bytes of a picture, row by row from the top. After an error in the
   * scene the source is closed, and every later call fails with that error. It
   * starts with the number and the time of the picture.
   */
  frame(n: number): Promise<Buffer>
  close(): Promise<void>
}

/** A page and all that serves it. */
interface Drawing {
  page: Page
  server: SceneServer
  uploads: Uploads
  closer: Closer
  limit: number
}

/** Throws an error of the page, with its place in the scene's own code. */
async function fail(thrown: Thrown, server: SceneServer): Promise<never> {
  const { message, place } = await server.explain({
    ...thrown,
    problemsBefore: 0,
  })
  throw new Error(place === undefined ? message : `${message}\nat ${place}`)
}

async function resultOf<Result>(
  outcome: Outcome<Result>,
  server: SceneServer
): Promise<Result> {
  return outcome.ok ? outcome.result : fail(outcome.error, server)
}

/** Remembers the first error in the page that no call of Node's would see. */
function watchErrors(page: Page, server: SceneServer): () => Promise<void> {
  let first: Error | undefined
  page.on('pageerror', (error) => (first ??= error))
  return async () => {
    if (first) await fail(thrownParts(first), server)
  }
}

function createSource(
  { page, server, uploads, closer, limit }: Drawing,
  scene: SceneInfo,
  renderer: string,
  throwIfFailed: () => Promise<void>
): FrameSource {
  const bytes = scene.width * scene.height * BYTES_PER_PIXEL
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
    // An error outside of drawing, such as in a timer of the scene
    await throwIfFailed()
    return uploads.take(url)
  }

  return {
    scene,
    sceneFile: server.sceneFile,
    ownFiles: server.ownFiles,
    renderer,
    async frame(n) {
      checkPicture(scene, n)
      try {
        return await within(limit, 'Not finished', draw(n))
      } catch (error) {
        // Says which picture failed, with a time for "frame --at"
        const at = `Picture ${n} (${timeText(n, scene)} s)`
        failure ??= new Error(`${at}: ${toError(error).message}`, {
          cause: error,
        })
        await closer.abandon()
        throw failure
      }
    },
    close() {
      failure ??= new Error('The pictures of this scene are closed')
      return closer.close()
    },
  }
}

/** Opens a scene in a browser of its own. Close it after use. */
export async function openFrames(
  sceneFile: string,
  { stop, limit = LONGEST_STEP }: OpenOptions = {}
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
    const server = await opened(
      'The server of the scene was not started',
      startServer(resolve(sceneFile), EXPORT_PAGE)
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
      'The page for the scene was not opened',
      // The limit is ours
      page.goto(server.pageUrl, { timeout: 0 })
    )
    await throwIfFailed()
    const loaded = await within(
      limit,
      'The code of the scene was not loaded',
      page.evaluate(() => window.videocontrol.load())
    )
    const scene = await resultOf(loaded, server)
    server.allowFiles(scene.files)
    const begun = await within(
      limit,
      'The scene had not loaded its files and finished create()',
      page.evaluate(() => window.videocontrol.open())
    )
    const renderer = await resultOf(begun, server)
    const drawing = { page, server, uploads, closer, limit }
    return createSource(drawing, scene, renderer, throwIfFailed)
  } catch (error) {
    await closer.abandon()
    throw error
  }
}
