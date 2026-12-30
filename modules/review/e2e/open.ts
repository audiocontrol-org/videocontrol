/** Shows a review with the pages as they were built, for the local tests. */
import { fileURLToPath } from 'node:url'
import { forOwnPage, listenLocally, type Page } from '@videocontrol/command'
import { DIRECTOR } from '@/drivers/director'
import { localPlace } from '@/drivers/local'
import { createGate } from '@/gate'
import { listenerOf } from '@/http'

const PAGES = fileURLToPath(new URL('../dist/page/', import.meta.url))

/** The same as openLocally, for anybody. */
export async function open(folder: string, who = DIRECTOR): Promise<Page> {
  const gate = createGate({
    login: { whoIs: async () => who },
    place: localPlace(folder, PAGES),
  })
  const { origin, close } = await listenLocally(forOwnPage(listenerOf(gate)))
  return { url: `${origin}/`, close }
}
