/** A place online with one video, in memory, for tests. */
import { fileFrom, type StoredFile } from '@/answers'
import { change } from '@/editions'
import { fakeLogin } from '@/login.fakes'
import { createOnlineGate, type OnlineSite } from '@/online'
import { sectionOf } from '@/section'
import { changeSite, readSite } from '@/site'
import type { ReviewStore } from '@/store'
import { fakeStore } from '@/store.fakes'
import { addName } from '@/videos'
import { belongTo } from '@/whose'

export const ORIGIN = 'https://review.test'
export const GATE = 'gate-1'
/** The video that most tests are about. */
export const BOAT = 'boat'

export const fileOf = (text: string): StoredFile =>
  fileFrom(new TextEncoder().encode(text))

const DOOR: Partial<Record<string, string>> = {
  ...{ 'index.html': 'the door', 'door.js': 'the door' },
  'videos.html': 'the list',
  'watch.html': '<title>{{title}}</title>{{film}}{{picture}}',
  'notice.html': '{{title}}: {{line}}',
}

type Pages = Pick<OnlineSite, 'page' | 'door'>

export const fakePages: Pages = {
  page: async (name) =>
    name === 'index.html' ? fileOf('the review page') : undefined,
  door: async (name) => {
    const text = DOOR[name]
    return text === undefined ? undefined : fileOf(text)
  },
}

/** Shows an edition at an open place. `seen` is the number that holds now. */
export async function showIn(
  store: ReviewStore,
  name: string,
  now: Parameters<typeof change>[2],
  seen = 0,
  title = 'Paper Boat'
): Promise<void> {
  if (!(await readSite(store)))
    await changeSite(store, 0, { gate: GATE, isOpen: true })
  const section = sectionOf(store, name)
  await belongTo(section, title)
  await addName(store, name)
  if (!(await change(section, seen, now))) throw new Error('It was changed')
}

/** A gate with a store and a login service. Nothing is published yet. */
export function fakeSite(
  pages = fakePages,
  service = fakeLogin(),
  files?: string
) {
  const store = fakeStore()
  const gate = createOnlineGate({
    ...{ store, service, files, gate: GATE, ...pages },
  })
  const ask = (path: string, init: RequestInit = {}) =>
    gate(new Request(`${ORIGIN}${path}`, init), '')
  const post = (path: string, body: unknown, headers: HeadersInit = {}) =>
    ask(path, {
      method: 'POST',
      headers: { origin: ORIGIN, ...headers },
      body: JSON.stringify(body),
    })
  return {
    ...{ store, service, gate, ask, post },
    /** The section of the video. */
    video: sectionOf(store, BOAT),
    show: (
      edition: string | null,
      seen: number,
      before: string | null = null,
      takesComments = false
    ) => showIn(store, BOAT, { edition, before, takesComments }, seen),
  }
}
export type FakeSite = ReturnType<typeof fakeSite>

/** The cookie that an answer sets, as a browser sends it back. */
export const cookieFrom = (response: Response): string =>
  (response.headers.get('set-cookie') ?? '').split(';')[0]
