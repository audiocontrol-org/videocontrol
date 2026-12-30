/** Servers that only this computer can reach. */
import { once } from 'node:events'
import {
  createServer,
  type IncomingMessage,
  type RequestListener,
} from 'node:http'

const LOCAL = '127.0.0.1'

export interface LocalServer {
  /** Such as http://127.0.0.1:50000. */
  readonly origin: string
  /** Ends all connections too. */
  close(): Promise<void>
}

/** The origin of the server that a request has reached. */
export const ownOrigin = ({ socket }: IncomingMessage): string =>
  `http://${LOCAL}:${socket.localPort}`

/**
 * Starts a server on a free port. It refuses requests for any other host, since
 * a page elsewhere can have its own host name lead to this computer.
 */
export async function listenLocally(
  answer: RequestListener
): Promise<LocalServer> {
  const server = createServer((request, response) => {
    if (`http://${request.headers.host}` === ownOrigin(request)) {
      answer(request, response)
    } else {
      response.writeHead(403).end('This host is not allowed')
    }
  })
  server.listen(0, LOCAL)
  await once(server, 'listening')
  const address = server.address()
  if (address === null || typeof address === 'string') {
    throw new Error('The local server has no port')
  }
  return {
    origin: `http://${LOCAL}:${address.port}`,
    async close() {
      const closed = once(server, 'close')
      server.close()
      server.closeAllConnections()
      await closed
    },
  }
}

/**
 * Answers only what this server's own page asks, or the user by an address. A
 * page of another origin could otherwise use the files that this one gives out. A browser does not name the origin in every request, such as one for
 * a picture, but then it says how far away the page is.
 */
export const forOwnPage =
  (answer: RequestListener): RequestListener =>
  (request, response) => {
    const { origin, 'sec-fetch-site': site } = request.headers
    const own = origin === undefined || origin === ownOrigin(request)
    if (own && site !== 'cross-site' && site !== 'same-site') {
      answer(request, response)
    } else {
      response.writeHead(403).end('This origin is not allowed')
    }
  }
