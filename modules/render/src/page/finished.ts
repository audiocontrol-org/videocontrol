/** Waits until the graphics chip has really drawn a picture. */
import { assertNotLost, createContext, made } from '@videocontrol/animation'
import { wait } from '@/page/wait'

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

  return async () => {
    const { RGBA, UNSIGNED_BYTE, TEXTURE_2D, TIMEOUT_EXPIRED } = gl
    assertNotLost(gl)
    gl.texImage2D(TEXTURE_2D, 0, RGBA, RGBA, UNSIGNED_BYTE, canvas)
    const fence = made(
      gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0),
      'a fence'
    )
    gl.flush()
    while (gl.clientWaitSync(fence, 0, 0) === TIMEOUT_EXPIRED) await wait(PAUSE)
    gl.deleteSync(fence)
    // Such a context ends every wait at once
    assertNotLost(gl)
  }
}
