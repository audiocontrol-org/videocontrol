/** Waits until the graphics chip has really drawn a picture. */
import { createContext, made } from '@videocontrol/scene'

export const nextPaint = () =>
  new Promise<void>((done) => requestAnimationFrame(() => done()))

/** How often to ask, in milliseconds. Browsers make it 4 or more. */
const PAUSE = 1

/**
 * Returns a function that resolves when everything drawn on the canvas so far
 * is finished. Drawing only queues work, and reading the pixels would hold up
 * the page. So the canvas is copied to a texture, which the chip can do only
 * after the picture, and a fence behind the copy tells when it is done.
 */
export function createFinishedCheck(
  canvas: HTMLCanvasElement
): () => Promise<void> {
  const { gl } = createContext(1, 1, 'The preview')
  gl.bindTexture(gl.TEXTURE_2D, made(gl.createTexture(), 'a texture'))

  return () => {
    const { RGBA, UNSIGNED_BYTE, TEXTURE_2D } = gl
    gl.texImage2D(TEXTURE_2D, 0, RGBA, RGBA, UNSIGNED_BYTE, canvas)
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) throw new Error('The WebGL graphics context was lost')
    gl.flush()
    return new Promise((done, fail) => {
      function ask(sync: WebGLSync): void {
        const status = gl.clientWaitSync(sync, 0, 0)
        if (status === gl.TIMEOUT_EXPIRED) {
          setTimeout(ask, PAUSE, sync)
          return
        }
        gl.deleteSync(sync)
        if (status === gl.WAIT_FAILED) {
          fail(new Error('The WebGL graphics context was lost'))
        } else {
          done()
        }
      }
      ask(fence)
    })
  }
}
