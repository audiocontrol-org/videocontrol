/** Asks a place for all that somebody must not get. */
import { addressOf } from '@/address'
import { LOG_IN_FIRST } from '@/answers'
import { atOnce } from '@/atOnce'
import { must } from '@/drivers/finding'
import { PAGES } from '@/gate'

export type Headed = Record<string, string>

/** Asks at the place, or at another address of it. */
export type Ask = (
  path: string,
  init?: RequestInit,
  at?: string
) => Promise<Response>

/** Never follows where an answer leads. */
export const askAt =
  ({
    address,
    ask,
  }: {
    address: string
    ask(request: Request): Promise<Response>
  }): Ask =>
  (path, init = {}, at = address) =>
    ask(new Request(`${at}${path}`, { redirect: 'manual', ...init }))

/** Sends something, as JSON. */
export const postWith =
  (ask: Ask) =>
  (path: string, headers: Headed, body: unknown = {}, at?: string) =>
    ask(path, { method: 'POST', headers, body: JSON.stringify(body) }, at)

/** A video that is there. */
export interface Target {
  name: string
  edition: string
  /** The ids of some of its files. */
  files: readonly string[]
}

/** Where people write, as far as they may. */
export const WRITES = ['/comments', '/decisions', '/scrapbook', '/screened']

/** As a stranger, and as somebody with this session. */
export const asEither = (cookie: string): readonly Headed[] => [{}, { cookie }]

/** All that belongs to a video. */
const pathsOf = ({ name, edition, files }: Target): readonly string[] =>
  [
    ...PAGES,
    ...['/review.json', '/page/index.html', '/page/page.js'],
    ...files.map((id) => addressOf(edition, id)),
  ].map((path) => `/${name}${path}`)

/** Tries everything, whole and in parts. */
export async function getsNothing(
  ask: Ask,
  target: Target,
  headers: Headed = {},
  places: readonly (string | undefined)[] = [undefined]
): Promise<void> {
  const paths = ['/', '/videos.json', ...pathsOf(target)]
  await refused(ask, paths, headers, places)
}

/** The same for one video, where somebody can open another one. */
export const cannotOpen = (
  ask: Ask,
  target: Target,
  headers: Headed
): Promise<void> => refused(ask, pathsOf(target), headers, [undefined])

async function refused(
  ask: Ask,
  paths: readonly string[],
  headers: Headed,
  places: readonly (string | undefined)[]
): Promise<void> {
  const ways: readonly RequestInit[] = [
    { headers },
    { headers: { ...headers, range: 'bytes=0-9' } },
    { headers, method: 'HEAD' },
  ]
  for (const at of places) {
    const door = await (await ask('/door/index.html', {}, at)).text()
    const requests = paths.flatMap((path) => ways.map((way) => ({ path, way })))
    await atOnce(requests, async ({ path, way }) => {
      const answer = await ask(path, way, at)
      const text = await answer.text()
      const where = `${way.method ?? 'GET'} ${at ?? ''}${path}`
      must(answer.status === 401, `${where} answered ${answer.status}`)
      must(
        way.method === 'HEAD' || [door, LOG_IN_FIRST].includes(text),
        `${where} showed something else than the login`
      )
    })
  }
}
