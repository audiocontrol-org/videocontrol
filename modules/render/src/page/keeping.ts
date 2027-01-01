/** Draws pictures, and lays only those sheets that were never laid before. */
import type { Host } from '@/page/host'
import { KEPT_ROUTE } from '@/keptRoute'

async function nameOf(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
}

async function ask(name: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`${KEPT_ROUTE}/${name}`, init)
  if (!response.ok) throw new Error(await response.text())
  return response
}

/**
 * Reads a PNG file without a blob: the browser keeps those for longer than they
 * are used, and has no room left after some 1600 pictures.
 */
async function pictureIn(response: Response): Promise<VideoFrame> {
  const data = await response.arrayBuffer()
  const decoder = new ImageDecoder({ data, type: 'image/png' })
  try {
    return (await decoder.decode()).image
  } finally {
    decoder.close()
  }
}

/**
 * Returns what draws a picture on the canvas of the host. What is given as the
 * maker stands for all that lays sheets, such as this program and the fonts: with
 * another one, no picture from before is used.
 */
export function createKeeping(
  host: Host,
  maker: string
): (frame: number) => Promise<void> {
  /** The sheets of the last picture, unless the host has laid them itself. */
  let last: { laid: string; picture?: VideoFrame } | undefined

  return async (frame) => {
    const laid = host.laid(frame)
    if (laid === undefined) return void host.draw(frame)
    if (last?.laid === laid) {
      if (last.picture) host.finish(frame, last.picture)
      else host.draw(frame)
      return
    }

    last?.picture?.close()
    last = undefined
    const name = await nameOf(maker + laid)
    const found = await ask(name)
    if (found.status === 200) {
      const picture = await pictureIn(found)
      last = { laid, picture }
      host.finish(frame, picture)
    } else {
      const sheets = host.draw(frame)
      last = { laid }
      await ask(name, { method: 'PUT', body: await sheets.convertToBlob() })
    }
  }
}
