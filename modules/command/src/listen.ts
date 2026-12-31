/** Servers that only this computer can reach, or only one network of it. */
import { once } from 'node:events'
import {
  createServer,
  type IncomingMessage,
  type RequestListener,
  type Server,
} from 'node:http'
import { hasCode } from './files'

/** This computer, for itself only. */
export const LOCAL = '127.0.0.1'

export interface LocalServer {
  /** Such as http://127.0.0.1:50000. */
  readonly origin: string
  /** Ends all connections too. */
  close(): Promise<void>
}

/** The origin of the server that a request has reached. */
export const ownOrigin = ({ socket }: IncomingMessage): string =>
  `http://${socket.localAddress}:${socket.localPort}`

async function begin(server: Server, at: string, port: number): Promise<void> {
  server.listen(port, at)
  try {
    await once(server, 'listening')
  } catch (error) {
    if (port === 0 || !hasCode(error, 'EADDRINUSE')) throw error
    await begin(server, at, 0)
  }
}

/**
 * Starts a server on this port, or on a free one if none is named or if it is
 * taken. It refuses requests for any other host, since
 * a page elsewhere can have its own host name lead to this computer. With another
 * address of this computer, those in its network can reach it instead.
 */
export async function listenLocally(
  answer: RequestListener,
  at = LOCAL,
  port = 0
): Promise<LocalServer> {
  const server = createServer((request, response) => {
    if (`http://${request.headers.host}` === ownOrigin(request)) {
      answer(request, response)
    } else {
      response.writeHead(403).end('This host is not allowed')
    }
  })
  await begin(server, at, port)
  const address = server.address()
  if (address === null || typeof address === 'string') {
    throw new Error('The local server has no port')
  }
  return {
    origin: `http://${at}:${address.port}`,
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
