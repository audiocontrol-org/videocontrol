/** Lets the gate answer the requests that a server of Node receives. */
import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from 'node:http'
import { pipeline } from 'node:stream/promises'
import { chunksIn } from '@/bytes'
import type { Gate } from '@/gate'

/** Far more than the longest comment needs, in bytes. */
const LONGEST_BODY = 64 * 1024

/** What was sent, or null if it is too long. */
async function bodyOf(request: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of request) {
    const bytes = Buffer.from(chunk)
    length += bytes.length
    // The rest is dropped, and not refused, so that the sender hears the answer
    if (length <= LONGEST_BODY) chunks.push(bytes)
  }
  return length > LONGEST_BODY ? null : Buffer.concat(chunks).toString('utf8')
}

async function pass(
  gate: Gate,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  const { url = '/', method, headers, socket } = request
  const sent = method === 'POST' ? await bodyOf(request) : undefined
  if (sent === null) {
    response.writeHead(413).end('This is too long')
    return
  }
  const known = Object.entries(headers).flatMap(([name, value]) =>
    typeof value === 'string' ? [[name, value]] : []
  )
  const {
    status,
    headers: answered,
    body,
  } = await gate(
    // The server has checked that this is its own name
    new Request(new URL(`http://${headers.host}${url}`), {
      method,
      headers: Object.fromEntries(known),
      body: sent,
    }),
    `${socket.remoteAddress}:${socket.remotePort}`
  )
  response.writeHead(status, Object.fromEntries(answered))
  if (body === null) response.end()
  else await pipeline(chunksIn(body), response)
}

export const listenerOf =
  (gate: Gate): RequestListener =>
  (request, response) => {
    // A player ends a request when it has enough, which is no problem of ours
    pass(gate, request, response).catch(() => response.destroy())
  }
