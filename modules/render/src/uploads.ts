/** Takes pictures from the page, which are too large for Playwright's channel. */
import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { listenLocally } from '@/listen'

export interface Uploads {
  /** Where the page has to post one picture of this many bytes. */
  expect(bytes: number): string
  /** The picture that was posted there. Throws unless it is complete. */
  take(url: string): Buffer
  close(): Promise<void>
}

interface Upload {
  bytes: number
  picture?: Buffer
}

/** The body of a request, or nothing as soon as it is longer than it may be. */
async function readUpTo(
  bytes: number,
  request: IncomingMessage
): Promise<Buffer | undefined> {
  const parts: Buffer[] = []
  let length = 0
  for await (const part of request.iterator({ destroyOnReturn: false })) {
    if (!Buffer.isBuffer(part)) throw new Error('The upload is not binary')
    length += part.length
    if (length > bytes) return undefined
    parts.push(part)
  }
  return Buffer.concat(parts)
}

/** Only a page from this origin that knows the address can post. */
export async function startUploads(pageOrigin: string): Promise<Uploads> {
  const uploads = new Map<string, Upload>()

  async function receive(
    request: IncomingMessage,
    response: ServerResponse
  ): Promise<void> {
    const upload = uploads.get(request.url ?? '')
    if (request.method !== 'POST' || !upload || upload.picture) {
      response.writeHead(403).end()
      return
    }
    response.setHeader('Access-Control-Allow-Origin', pageOrigin)
    const picture = await readUpTo(upload.bytes, request)
    if (!picture) {
      // The rest is not read, so the connection cannot be used again
      response.writeHead(413, { Connection: 'close' })
      response.end(() => request.destroy())
      return
    }
    upload.picture = picture
    response.writeHead(204).end()
  }

  const { origin, close } = await listenLocally((request, response) => {
    // A picture that breaks off is missing when it is taken
    receive(request, response).catch(() => response.destroy())
  })

  return {
    expect(bytes) {
      const path = `/${randomBytes(32).toString('hex')}`
      uploads.set(path, { bytes })
      return origin + path
    },
    take(url) {
      const path = new URL(url).pathname
      const upload = uploads.get(path)
      uploads.delete(path)
      if (!upload) throw new Error('No picture was expected at this address')
      const { bytes, picture } = upload
      if (picture?.length !== bytes) {
        throw new Error(
          `The page sent ${picture?.length ?? 0} bytes for a picture of ${bytes}`
        )
      }
      return picture
    },
    close,
  }
}
