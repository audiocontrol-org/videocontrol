/** A place to publish to, in memory, for tests. */
import type { OnlinePlace } from '@/drivers/driver'
import { createOnlineGate } from '@/online'
import { fakeLogin } from '@/login.fakes'
import { BOAT, fakePages, ORIGIN } from '@/online.fakes'
import { pagesIn } from '@/pagesIn'
import { publish } from '@/publish'
import { sectionOf } from '@/section'
import { hashOf, randomKey } from '@/store'
import { fakeStore, type FakeStore } from '@/store.fakes'
import { answerStore, storeAt } from '@/storeOver'

export interface FakePlace extends OnlinePlace {
  gate: string
  kept: FakeStore
  /** The ids of the gates that were installed, the newest at the end. */
  installed: string[]
  missing: string[]
  /** Where pages load files from besides. */
  files?: string
  /** Answers instead of the gate, to make a place that is open. */
  instead?: (request: Request) => Response | undefined
}

export async function fakePlace(): Promise<FakePlace> {
  const key = randomKey()
  const keyHash = await hashOf(key)
  const kept = fakeStore()
  const service = fakeLogin()
  const { door } = fakePages
  const originOf = (index: number) =>
    index === place.installed.length - 1 ? ORIGIN : `https://old-${index}.test`
  const ask = async (request: Request): Promise<Response> => {
    const { origin } = new URL(request.url)
    const gate = place.installed.find((_, index) => originOf(index) === origin)
    if (gate === undefined) return new Response('Not found', { status: 404 })
    const forStore = answerStore({ store: kept, keyHash, gate })
    const online = createOnlineGate({
      ...{ store: kept, service, gate, door, page: pagesIn(kept, gate) },
      files: place.files,
    })
    return (
      place.instead?.(request) ??
      (await forStore(request)) ??
      online(request, '')
    )
  }
  const place: FakePlace = {
    ...{ address: ORIGIN, gate: 'gate-1', kept, installed: [], missing: [] },
    ...{ closed: ['/made-up/signup', '/store'], ask },
    store: storeAt({ address: ORIGIN, key, ask }),
    isEmpty: async () => place.installed.length === 0,
    async install() {
      place.installed.push(place.gate)
    },
    earlier: async () =>
      place.installed.flatMap((gate, index) =>
        gate === place.gate ? [] : [originOf(index)]
      ),
    missingForLogin: async () => place.missing,
  }
  return place
}

type Whole = Parameters<typeof publish>[0]

/** Publishes a video at a place, as the command does. */
export const publishAt = (
  place: FakePlace,
  {
    name = BOAT,
    ...more
  }: Pick<Whole, 'described' | 'pages' | 'say' | 'files'> & { name?: string }
): Promise<string> =>
  publish({
    ...{ ...more, name, place, keyFile: '/keys/mine.key' },
    section: sectionOf(place.store, name),
    address: `${place.address}/${name}`,
  })
