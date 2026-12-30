/** A review as it is online, in memory, for tests. */
import type { StoredFile } from '@/answers'
import { change } from '@/editions'
import { fakeLogin } from '@/login.fakes'
import { createOnlineGate } from '@/online'
import { fakeStore } from '@/store.fakes'

export const ORIGIN = 'https://review.test'
export const GATE = 'gate-1'

export const fileOf = (text: string): StoredFile => {
  const bytes = new TextEncoder().encode(text)
  return {
    size: bytes.length,
    read: (part = { first: 0, last: bytes.length - 1 }) =>
      new Blob([bytes.slice(part.first, part.last + 1)]).stream(),
  }
}

/** A gate with a store and a login service. Nothing is published yet. */
export function fakeSite() {
  const store = fakeStore()
  const service = fakeLogin()
  const gate = createOnlineGate({
    ...{ store, service, gate: GATE },
    page: async (name) =>
      name === 'index.html' ? fileOf('the review page') : undefined,
    door: async (name) =>
      ['index.html', 'door.js'].includes(name) ? fileOf('the door') : undefined,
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
    show: (
      edition: string | null,
      seen: number,
      before: string | null = null
    ) =>
      change(store, seen, {
        ...{ edition, before, gate: GATE, takesComments: false },
      }),
  }
}
export type FakeSite = ReturnType<typeof fakeSite>

/** The cookie that an answer sets, as a browser sends it back. */
export const cookieFrom = (response: Response): string =>
  (response.headers.get('set-cookie') ?? '').split(';')[0]
