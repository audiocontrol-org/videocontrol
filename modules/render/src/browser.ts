/** Draws the pictures of a scene in a browser, for Node. */
import { resolve } from 'node:path'
import { checkPicture } from '@videocontrol/scene'
import { toError } from '@videocontrol/video-core'
import type { Page } from 'playwright'
import { createCloser, type Closer } from '@/closer'
import { launchBrowser } from '@/launch'
import type { Outcome, SceneInfo } from '@/page/exportPage'
import { EXPORT_PAGE, startServer, type SceneServer } from '@/server'
import { thrownParts, type Thrown } from '@/thrown'
import { startUploads, type Uploads } from '@/uploads'

const BYTES_PER_PIXEL = 4

export interface FrameSource {
  readonly scene: SceneInfo
  /** What draws, such as the name of the graphics chip. */
  readonly renderer: string
  /**
   * The RGBA bytes of a picture, row by row from the top. After an error in the
   * scene the source is closed, and every later call fails with that error.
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
  { page, server, uploads, closer }: Drawing,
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
    renderer,
    async frame(n) {
      checkPicture(scene, n)
      try {
        return await draw(n)
      } catch (error) {
        failure ??= toError(error)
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

/**
 * Opens a scene in a browser of its own. Close it after use. The signal closes
 * it at any time, also while it opens, and whatever waits for it then fails.
 */
export async function openFrames(
  sceneFile: string,
  stop?: AbortSignal
): Promise<FrameSource> {
  const closer = createCloser()

  async function opened<Thing>(
    opening: Promise<Thing>,
    close: (thing: Thing) => Promise<void>
  ): Promise<Thing> {
    const thing = await opening
    closer.add(() => close(thing))
    stop?.throwIfAborted()
    return thing
  }

  stop?.addEventListener('abort', closer.abandon, { once: true })
  closer.add(async () => stop?.removeEventListener('abort', closer.abandon))
  try {
    stop?.throwIfAborted()
    const server = await opened(
      startServer(resolve(sceneFile), EXPORT_PAGE),
      ({ close }) => close()
    )
    const uploads = await opened(startUploads(server.origin), ({ close }) =>
      close()
    )
    const browser = await opened(launchBrowser(), (browser) => browser.close())

    const page = await browser.newPage()
    const throwIfFailed = watchErrors(page, server)
    await page.goto(server.pageUrl)
    await throwIfFailed()
    const loaded = await page.evaluate(() => window.videocontrol.load())
    const scene = await resultOf(loaded, server)
    server.allowFiles(scene.files)
    const begun = await page.evaluate(() => window.videocontrol.open())
    const renderer = await resultOf(begun, server)
    const drawing = { page, server, uploads, closer }
    return createSource(drawing, scene, renderer, throwIfFailed)
  } catch (error) {
    await closer.abandon()
    throw error
  }
}
