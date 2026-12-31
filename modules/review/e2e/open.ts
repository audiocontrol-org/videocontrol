/** Shows a review with the pages as they were built, for the local tests. */
import { basename, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { forOwnPage, listenLocally, type Page } from '@videocontrol/command'
import { DIRECTOR } from '@/drivers/director'
import { fileAt, localGate, makeReview } from '@/drivers/local'
import type { Gate } from '@/gate'
import { listenerOf } from '@/http'
import { fakeLogin } from '@/login.fakes'
import { BOAT, fakeSite, type FakeSite } from '@/online.fakes'
import { putReview } from '@/put'

const built = (path: string): string =>
  fileURLToPath(new URL(`../dist/${path}`, import.meta.url))

const PAGES = {
  page: (name: string) => fileAt(built(`page/${name}`)),
  door: (name: string) => fileAt(built(`door/${name}`)),
}

async function serve(gate: Gate): Promise<Page> {
  const { origin, close } = await listenLocally(forOwnPage(listenerOf(gate)))
  return { url: `${origin}/`, close }
}

/** The same as openLocally, for anybody. */
export async function open(
  folder: string,
  who = DIRECTOR
): Promise<Page & { top: string }> {
  const login = { whoIs: async () => who }
  const { url: top, close } = await serve(
    localGate(dirname(folder), login, PAGES)
  )
  return { url: `${top}${basename(folder)}/`, top, close }
}

/** The same as it is online, with a store in memory and a made-up login. */
export async function openOnline(
  folder: string,
  people: Readonly<Record<string, string>>,
  takesComments = false
): Promise<Page & { top: string; site: FakeSite; edition: string }> {
  const site = fakeSite(PAGES, fakeLogin(people))
  const edition = await putReview(site.video, await makeReview(folder))
  await site.show(edition, 0, null, takesComments)
  const { url: top, close } = await serve(site.gate)
  return { url: `${top}${BOAT}/`, top, close, site, edition }
}
