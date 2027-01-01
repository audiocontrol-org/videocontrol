/** Draws pictures for Node, which calls window.videocontrol. */
import type { Animation } from '@videocontrol/animation'
import type { Outcome, AnimationInfo } from '@/page/exportPage'
import { createHost, type Host } from '@/page/host'
import { loadAnimation } from '@/page/loadAnimation'
import { createKeeping } from '@/page/keeping'
import { createReader } from '@/page/reader'
import { rendererName } from '@/page/renderer'
import { thrownParts } from '@/thrown'

let loaded: Animation | undefined
let opened: {
  host: Host
  draw: (frame: number) => Promise<unknown>
  read: (canvas: HTMLCanvasElement) => ImageData
}

async function attempt<Result>(
  work: () => Promise<Result>
): Promise<Outcome<Result>> {
  try {
    return { ok: true, result: await work() }
  } catch (error) {
    return { ok: false, error: thrownParts(error) }
  }
}

const infoOf = ({
  width,
  height,
  frameRate,
  seconds,
  seed,
  files,
}: Animation): AnimationInfo => ({
  width,
  height,
  frameRate,
  seconds,
  seed,
  files,
})

window.videocontrol = {
  load: () =>
    attempt(async () => {
      loaded = await loadAnimation()
      return infoOf(loaded)
    }),

  open: (maker) =>
    attempt(async () => {
      if (!loaded)
        throw new Error('The animation must be loaded before it is opened')
      const host = await createHost(loaded, 1)
      const renderer = rendererName()
      opened = {
        host,
        draw:
          maker === undefined
            ? async (frame) => host.draw(frame)
            : createKeeping(host, maker + renderer),
        read: createReader(loaded.width, loaded.height),
      }
      return renderer
    }),

  send: (frame, url) =>
    attempt(async () => {
      const { host, draw, read } = opened
      await draw(frame)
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
