/**
 * What runs at Netlify, before every address of the site. `install` writes the
 * settings into the same file, in front of this.
 */
import { getStore } from '@netlify/blobs'
import { z } from 'zod'
import { fileFrom } from '@/answers'
import { identityLogin, SETTINGS_PATH, wayShape } from '@/drivers/netlify/login'
import { blobStore } from '@/drivers/netlify/store'
import { createOnlineGate } from '@/online'
import { pagesIn } from '@/pagesIn'
import { answerStore, knowsKey } from '@/storeOver'

const { gate, keyHash, ways, door, files } = z
  .strictObject({
    gate: z.string(),
    keyHash: z.string(),
    ways: z.array(wayShape),
    /** The files of the page to log in, in Base64. */
    door: z.record(z.string(), z.string()),
    /** Where the files of reviews are, if they are not in the store. */
    files: z.string().optional(),
  })
  .parse(Reflect.get(globalThis, 'videocontrolReview'))

const doorFiles = new Map(
  Object.entries(door).map(([name, text]) => [
    name,
    fileFrom(Uint8Array.from(atob(text), (one) => one.charCodeAt(0))),
  ])
)

interface Context {
  /** Lets Netlify itself answer. */
  next(request: Request): Promise<Response>
}

export default async function answer(
  request: Request,
  context: Context
): Promise<Response> {
  const { origin, pathname } = new URL(request.url)
  // Netlify also runs this file where there is no store, to read "config"
  const store = blobStore(getStore({ name: 'review', consistency: 'strong' }))
  const stored = await answerStore({ store, keyHash, gate })(request)
  if (stored) return stored
  // Only for the command that says what is still to be done
  if (pathname === SETTINGS_PATH && (await knowsKey(request, keyHash))) {
    // Neither the key nor the session concerns the service
    return context.next(new Request(request.url))
  }
  const service = identityLogin({
    ...{ origin, ways },
    ask: (asked) => fetch(asked),
    passOn: (asked) => context.next(asked),
  })
  return createOnlineGate({
    ...{
      store,
      service,
      gate,
      files,
      page: pagesIn(store, gate),
      door: async (name) => doorFiles.get(name),
    },
  })(request, '')
}

export const config = { path: '/*' }
