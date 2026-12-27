/** Servers that only this computer can reach. */
import type { Server } from 'node:http'

export const LOCAL = '127.0.0.1'

/** The address of a listening server, such as http://127.0.0.1:5000. */
export function originOf(server: Pick<Server, 'address'>): string {
  const address = server.address()
  if (address === null || typeof address === 'string') {
    throw new Error('The local server has no port')
  }
  return `http://${LOCAL}:${address.port}`
}
