/** Draws pictures for Node, which calls window.videocontrol. */
import { defineScene, type Scene } from '@videocontrol/scene'
import { errorMessage } from '@videocontrol/video-core'
import type { Outcome, SceneInfo } from '@/page/exportPage'
import { createHost, type Host } from '@/page/host'
import { createReader } from '@/page/reader'
import { rendererName } from '@/page/renderer'

let loaded: Scene | undefined
let opened: { host: Host; read: (canvas: HTMLCanvasElement) => ImageData }

async function attempt<Result>(
  work: () => Promise<Result>
): Promise<Outcome<Result>> {
  try {
    return { ok: true, result: await work() }
  } catch (error) {
    return { ok: false, message: errorMessage(error) }
  }
}

async function loadScene(): Promise<Scene> {
  const { default: scene } = await import('virtual:videocontrol-scene')
  if (!scene) {
    throw new Error(
      'The file of a scene must have the scene as its default export'
    )
  }
  return defineScene(scene)
}

const infoOf = ({
  width,
  height,
  frameRate,
  seconds,
  seed,
  files,
}: Scene): SceneInfo => ({ width, height, frameRate, seconds, seed, files })

window.videocontrol = {
  load: () =>
    attempt(async () => {
      loaded = await loadScene()
      return infoOf(loaded)
    }),

  open: () =>
    attempt(async () => {
      if (!loaded)
        throw new Error('The scene must be loaded before it is opened')
      const host = await createHost(loaded, 1)
      opened = { host, read: createReader(loaded.width, loaded.height) }
      return rendererName()
    }),

  send: (frame, url) =>
    attempt(async () => {
      const { host, read } = opened
      host.draw(frame)
      const { data } = read(host.canvas)
      // As a blob, because the browser's debugger, through which Playwright
      // works, takes far longer for a request that holds the bytes themselves
      const body = new Blob([data])
      const response = await fetch(url, { method: 'POST', body })
      if (!response.ok) {
        throw new Error(`Picture ${frame} was refused: ${response.status}`)
      }
    }),
}
