/** Lets the gate answer the requests that a server of Node receives. */
import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from 'node:http'
import { pipeline } from 'node:stream/promises'
import { chunksIn } from '@/bytes'

async function pass(
  gate: (request: Request) => Promise<Response>,
  { url = '/', method, headers }: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  const known = Object.entries(headers).flatMap(([name, value]) =>
    typeof value === 'string' ? [[name, value]] : []
  )
  const {
    status,
    headers: answered,
    body,
  } = await gate(
    new Request(new URL(url, 'http://localhost'), {
      method,
      headers: Object.fromEntries(known),
    })
  )
  response.writeHead(status, Object.fromEntries(answered))
  if (body === null) response.end()
  else await pipeline(chunksIn(body), response)
}

export const listenerOf =
  (gate: (request: Request) => Promise<Response>): RequestListener =>
  (request, response) => {
    // A player ends a request when it has enough, which is no problem of ours
    pass(gate, request, response).catch(() => response.destroy())
  }
