/** A review as it is online, in memory, for tests. */
import { fileFrom, type StoredFile } from '@/answers'
import { change } from '@/editions'
import { fakeLogin } from '@/login.fakes'
import { createOnlineGate, type OnlineSite } from '@/online'
import { fakeStore } from '@/store.fakes'

export const ORIGIN = 'https://review.test'
export const GATE = 'gate-1'

export const fileOf = (text: string): StoredFile =>
  fileFrom(new TextEncoder().encode(text))

const DOOR: Partial<Record<string, string>> = {
  ...{ 'index.html': 'the door', 'door.js': 'the door' },
  'watch.html': '<title>{{title}}</title>{{picture}}',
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

/** A gate with a store and a login service. Nothing is published yet. */
export function fakeSite(pages = fakePages, service = fakeLogin()) {
  const store = fakeStore()
  const gate = createOnlineGate({ store, service, gate: GATE, ...pages })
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
    show: (
      edition: string | null,
      seen: number,
      before: string | null = null,
      takesComments = false
    ) =>
      change(store, seen, {
        ...{ edition, before, gate: GATE, takesComments },
      }),
  }
}
export type FakeSite = ReturnType<typeof fakeSite>

/** The cookie that an answer sets, as a browser sends it back. */
export const cookieFrom = (response: Response): string =>
  (response.headers.get('set-cookie') ?? '').split(';')[0]
