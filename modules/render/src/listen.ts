/** Servers that only this computer can reach. */
import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'

const LOCAL = '127.0.0.1'

export interface LocalServer {
  /** Such as http://127.0.0.1:50000. */
  readonly origin: string
  /** Ends all connections too. */
  close(): Promise<void>
}

/** Starts a server on a free port. */
export async function listenLocally(
  answer: RequestListener
): Promise<LocalServer> {
  const server = createServer(answer)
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
