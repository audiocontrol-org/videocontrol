/**
 * Asks a review that is online for all that it must not give. A mistake there
 * opens the review, so every driver has to pass this.
 */
import { addressOf } from '@/address'
import { atOnce } from '@/atOnce'
import { readNow, withdraw } from '@/editions'
import { asFriend, checkFriends } from '@/drivers/checkFriends'
import { findingsOf, must, otherThan, type Finding } from '@/drivers/finding'
import { LOG_IN_FIRST, type StoredFile } from '@/answers'
import { PAGES } from '@/gate'
import { admit, invite, peopleIn, remove } from '@/people'
import { begin, end } from '@/session'
import { KEYS, randomKey, type ReviewStore } from '@/store'

export interface CheckedPlace {
  /** Where it is, without a slash at the end. */
  address: string
  /** Where earlier versions of it still answer. */
  earlier: readonly string[]
  store: ReviewStore
  /** What the login service could do besides, and must not. */
  closed: readonly string[]
  /** What was published there. */
  edition: string
  title: string
  files: ReadonlyMap<string, StoredFile>
  /** Whether nobody uses it, so that the review can be withdrawn. */
  isForTests: boolean
  ask(request: Request): Promise<Response>
}

/** Somebody made up, who is really invited while a check runs. */
interface Visitor {
  email: string
  cookie: string
}

async function letIn(store: ReviewStore, email: string): Promise<Visitor> {
  await invite(store, { email, name: 'A check', isDirector: true })
  const invitation = await admit(store, {
    ...{ issuer: 'check', id: randomKey(), email, emailVerified: true },
  })
  if (invitation === undefined) throw new Error('The invitation did not work')
  const [cookie] = (await begin(store, invitation)).split(';')
  return { email, cookie }
}

/** Where people write, as far as they may. */
const WRITES = ['/comments', '/decisions', '/screened']

type Headed = Record<string, string>

/** As a stranger, and as somebody with this session. */
const asEither = (cookie: string): readonly Headed[] => [{}, { cookie }]

const bytesOf = async (from: Response): Promise<Uint8Array> =>
  new Uint8Array(await from.arrayBuffer())

const same = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length &&
  one.every((byte, index) => byte === other[index])

function checksOf(place: CheckedPlace) {
  const { address, store, files, title, edition } = place
  const ask = (path: string, init: RequestInit = {}, at = address) =>
    place.ask(new Request(`${at}${path}`, { redirect: 'manual', ...init }))
  const post = (
    path: string,
    headers: Headed,
    body: unknown = {},
    at = address
  ) => ask(path, { method: 'POST', headers, body: JSON.stringify(body) }, at)
  const fileAt = (id: string) => addressOf(edition, id)
  const everywhere = [address, ...place.earlier]

  /** Gives the check a visitor, who is gone afterwards. */
  async function asVisitor(
    run: (visitor: Visitor) => Promise<void>
  ): Promise<void> {
    const email = `${randomKey()}@check.invalid`
    try {
      const visitor = await letIn(store, email)
      await run(visitor)
      const { cookie } = visitor
      await end(store, new Request(address, { headers: { cookie } }))
    } finally {
      if ((await peopleIn(store)).some((one) => one.email === email)) {
        await remove(store, email)
      }
    }
  }

  /** Everything, whole and in parts. */
  async function getsNothing(
    headers: Headed = {},
    places: readonly string[] = everywhere
  ) {
    const paths = [
      ...PAGES,
      ...['/review.json', '/page/index.html', '/page/page.js'],
      ...[...files.keys()].map(fileAt),
    ]
    const ways: readonly RequestInit[] = [
      { headers },
      { headers: { ...headers, range: 'bytes=0-9' } },
      { headers, method: 'HEAD' },
    ]
    for (const at of places) {
      const door = await (await ask('/door/index.html', {}, at)).text()
      const requests = paths.flatMap((path) =>
        ways.map((way) => ({ path, way }))
      )
      await atOnce(requests, async ({ path, way }) => {
        const answer = await ask(path, way, at)
        const text = await answer.text()
        const where = `${way.method ?? 'GET'} ${at}${path}`
        must(answer.status === 401, `${where} answered ${answer.status}`)
        must(
          way.method === 'HEAD' ||
            text === (PAGES.includes(path) ? door : LOG_IN_FIRST),
          `${where} showed something else than the login`
        )
      })
    }
  }

  const checks: Record<string, () => Promise<void>> = {
    'A stranger gets nothing': async () => {
      await getsNothing()
      // Nothing that somebody else just watched may be left on the way
      await asVisitor(async ({ cookie }) => {
        for (const id of files.keys()) {
          const headers = { cookie, range: 'bytes=0-9' }
          await (await ask(fileAt(id), { headers })).arrayBuffer()
        }
        await getsNothing()
      })
    },
    'A made-up login gets nothing': () =>
      asVisitor(async ({ cookie }) => {
        for (const made of [
          otherThan(cookie),
          `${cookie.split('.')[0]}.${randomKey()}`,
          cookie.split('.')[0],
        ])
          await getsNothing({ cookie: made })
        const body = { proof: 'made up for a check' }
        const answer = await post('/login', { origin: address }, body)
        must(
          answer.status === 401 && !answer.headers.has('set-cookie'),
          `A made-up proof was answered with ${answer.status}`
        )
      }),
    'An invited person gets what was built': () =>
      asVisitor(async ({ cookie }) => {
        const shown = await ask('/review.json', { headers: { cookie } })
        must(shown.status === 200, `The review answered ${shown.status}`)
        const text = await shown.text()
        must(
          text.includes(JSON.stringify(title)) && text.includes(edition),
          'Another review is shown'
        )
        for (const [id, built] of files) {
          const middle = Math.floor(built.size / 2)
          const headers = { cookie, range: `bytes=${middle}-${middle + 9}` }
          const part = await ask(fileAt(id), { headers })
          must(part.status === 206, `${id} cannot begin in the middle`)
          // It may end with the piece that it begins in
          const got = await bytesOf(part)
          const own = await bytesOf(
            new Response(built.read({ first: middle, last: middle + 9 }))
          )
          must(
            got.length > 0 && same(got, own.subarray(0, got.length)),
            `${id} is another one in the middle`
          )
          // A video is large, and somebody pays for what is sent
          if (!place.isForTests) continue
          const whole = await ask(fileAt(id), { headers: { cookie } })
          must(
            same(
              await bytesOf(whole),
              await bytesOf(new Response(built.read()))
            ),
            `${id} is another one`
          )
        }
      }),
    'An earlier address lets nobody in': () =>
      asVisitor(async ({ cookie }) => {
        await getsNothing({ cookie }, place.earlier)
        for (const at of place.earlier)
          for (const path of ['/login', ...WRITES])
            for (const headers of asEither(cookie)) {
              const answer = await post(
                path,
                { ...headers, origin: at },
                {},
                at
              )
              must(
                [401, 503].includes(answer.status) &&
                  !answer.headers.has('set-cookie'),
                `${at}${path} answered ${answer.status}`
              )
            }
      }),
    'Somebody who has logged out gets nothing': () =>
      asVisitor(async ({ cookie }) => {
        await post('/logout', { cookie, origin: address })
        await getsNothing({ cookie })
      }),
    'Somebody who was removed gets nothing': () =>
      asVisitor(async ({ email, cookie }) => {
        await remove(store, email)
        await getsNothing({ cookie })
        const again = await letIn(store, email)
        await getsNothing({ cookie })
        const headers = { cookie: again.cookie }
        await end(store, new Request(address, { headers }))
      }),
    'What another website sends is refused': () =>
      asVisitor(async ({ cookie }) => {
        const elsewhere = 'https://elsewhere.invalid'
        const both: Headed[] = [{ cookie, origin: elsewhere }, { cookie }]
        for (const headers of both)
          for (const path of ['/login', '/logout']) {
            const { status } = await post(path, headers, { proof: 'x' })
            must(status === 403, `${path} answered ${status}`)
          }
        for (const headers of both)
          for (const path of WRITES) {
            const { status } = await post(path, headers)
            must([403, 405].includes(status), `${path} answered ${status}`)
          }
        const { status } = await ask('/review.json', { headers: { cookie } })
        must(status === 200, 'It logged somebody out')
      }),
    'What is not offered is refused': () =>
      asVisitor(async ({ cookie }) => {
        // People can log in while this runs, so sessions do not count
        // While comments are open, they also write
        const isOpen = (await readNow(store))?.takesComments === true
        const others: string[] = [
          KEYS.sessions,
          ...(isOpen ? [KEYS.comments, KEYS.presses] : []),
        ]
        const kept = async () =>
          (await store.list(''))
            .filter((key) => !others.some((one) => key.startsWith(one)))
            .sort()
            .join()
        const before = await kept()
        for (const path of WRITES) {
          const own = await post(path, { cookie, origin: address })
          const refused = isOpen ? [400, 405] : [405]
          must(refused.includes(own.status), `${path} answered ${own.status}`)
          const { status } = await post(path, { origin: address })
          must(status === 401, `${path} answered a stranger with ${status}`)
        }
        must((await kept()) === before, 'Something was stored')
      }),
    'The login service offers nothing else': async () => {
      for (const at of everywhere)
        for (const path of place.closed)
          for (const { status } of [
            await ask(path, {}, at),
            await post(path, { origin: at }, {}, at),
          ])
            must(status === 401, `${at}${path} answered ${status}`)
    },
    'Only a link opens a video for friends': () =>
      checkFriends({ store, ask, earlier: place.earlier }),
    'Nobody on the way keeps a copy': () =>
      asVisitor(({ cookie }) =>
        asFriend({ store, ask }, async (friend) => {
          const own = ['/', '/review.json', ...[...files.keys()].map(fileAt)]
          for (const headers of asEither(cookie))
            for (const path of [...own, ...friend.paths]) {
              const answer = await ask(path, { headers })
              await answer.body?.cancel()
              must(
                answer.headers.get('cache-control') === 'no-store',
                `${path} can be kept`
              )
            }
        })
      ),
  }
  const last: typeof checks = {
    'Nobody gets anything after it is withdrawn': () =>
      asVisitor(async ({ cookie }) => {
        await asFriend({ store, ask }, async (friend) => {
          await withdraw(store)
          await friend.getsNothing()
        })
        await getsNothing({ cookie })
        await getsNothing()
      }),
  }
  return [
    ...Object.entries(checks),
    ...(place.isForTests ? Object.entries(last) : []),
  ]
}

/** What is wrong with a place. Nothing, if the list is empty. */
export async function checkPlace(
  place: CheckedPlace
): Promise<readonly Finding[]> {
  const found: Finding[] = []
  for (const [check, run] of checksOf(place))
    found.push(...(await findingsOf(check, run)))
  return found
}
