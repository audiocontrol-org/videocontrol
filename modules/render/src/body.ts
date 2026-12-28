/** Reads what a page sends. */
import type { IncomingMessage } from 'node:http'

/** The body of a request, or nothing as soon as it is longer than it may be. */
export async function readUpTo(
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
