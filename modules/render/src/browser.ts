/** Draws the pictures of a scene in a browser, for Node. */
import { resolve } from 'node:path'
import { checkPicture } from '@videocontrol/scene'
import { toError } from '@videocontrol/video-core'
import type { Page } from 'playwright'
import { createCloser, type Closer } from '@/closer'
import { launchBrowser } from '@/launch'
import type { Outcome, SceneInfo } from '@/page/exportPage'
import { EXPORT_PAGE, startServer, type SceneServer } from '@/server'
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

/** What Vite could not load is not in the browser's own message. */
function resultOf<Result>(
  outcome: Outcome<Result>,
  { problems }: SceneServer
): Result {
  if (outcome.ok) return outcome.result
  throw new Error([outcome.message, ...problems].join('\n'))
}

/** Remembers the first error in the page that no call of Node's would see. */
function watchErrors(page: Page): () => void {
  let first: Error | undefined
  page.on('pageerror', (error) => (first ??= error))
  return () => {
    if (first) throw first
  }
}

function createSource(
  page: Page,
  throwIfFailed: () => void,
  server: SceneServer,
  uploads: Uploads,
  scene: SceneInfo,
  renderer: string,
  closer: Closer
): FrameSource {
  const bytes = scene.width * scene.height * BYTES_PER_PIXEL
  let failure: Error | undefined

  async function draw(n: number): Promise<Buffer> {
    if (failure) throw failure
    throwIfFailed()
    const url = uploads.expect(bytes)
    const outcome = await page.evaluate(
      ([frame, to]) => window.videocontrol.send(frame, to),
      [n, url] as const
    )
    resultOf(outcome, server)
    // An error outside of drawing, such as in a timer of the scene
    throwIfFailed()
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

/** Opens a scene in a browser of its own. Close it after use. */
export async function openFrames(sceneFile: string): Promise<FrameSource> {
  const closer = createCloser()
  try {
    const server = await startServer(resolve(sceneFile), EXPORT_PAGE)
    closer.add(server.close)
    const uploads = await startUploads(server.origin)
    closer.add(uploads.close)
    const browser = await launchBrowser()
    closer.add(() => browser.close())

    const page = await browser.newPage()
    const throwIfFailed = watchErrors(page)
    await page.goto(server.pageUrl)
    throwIfFailed()
    const loaded = await page.evaluate(() => window.videocontrol.load())
    const scene = resultOf(loaded, server)
    server.allowFiles(scene.files)
    const opened = await page.evaluate(() => window.videocontrol.open())
    const renderer = resultOf(opened, server)
    return createSource(
      page,
      throwIfFailed,
      server,
      uploads,
      scene,
      renderer,
      closer
    )
  } catch (error) {
    await closer.abandon()
    throw error
  }
}
