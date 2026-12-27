/** Takes pictures from the page, which are too large for Playwright's channel. */
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http'
import { buffer } from 'node:stream/consumers'
import { LOCAL, originOf } from '@/listen'

export interface Uploads {
  /** Where the page has to post the picture with this number. */
  urlFor(id: number): string
  /** The picture that was posted. Throws unless it has this many bytes. */
  take(id: number, bytes: number): Buffer
  close(): Promise<void>
}

/** Only a page from this origin that knows the address can post. */
export async function startUploads(pageOrigin: string): Promise<Uploads> {
  const token = randomBytes(32).toString('hex')
  const pathFor = (id: number) => `/${token}/${id}`
  const received = new Map<string, Buffer>()

  async function receive(
    request: IncomingMessage,
    response: ServerResponse
  ): Promise<void> {
    const { method, url = '' } = request
    if (method !== 'POST' || !url.startsWith(`/${token}/`)) {
      response.writeHead(403).end()
      return
    }
    received.set(url, await buffer(request))
    response.setHeader('Access-Control-Allow-Origin', pageOrigin)
    response.writeHead(204).end()
  }

  const server = createServer((request, response) => {
    // A picture that breaks off is missing when it is taken
    receive(request, response).catch(() => response.destroy())
  })
  server.listen(0, LOCAL)
  await once(server, 'listening')
  const origin = originOf(server)

  return {
    urlFor: (id) => `${origin}${pathFor(id)}`,
    take(id, bytes) {
      const picture = received.get(pathFor(id))
      received.delete(pathFor(id))
      if (picture?.length !== bytes) {
        throw new Error(
          `The page sent ${picture?.length ?? 0} bytes for a picture of ${bytes}`
        )
      }
      return picture
    },
    async close() {
      const closed = once(server, 'close')
      server.close()
      server.closeAllConnections()
      await closed
    },
  }
}
