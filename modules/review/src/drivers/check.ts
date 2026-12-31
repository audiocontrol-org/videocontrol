/**
 * Asks a place online for all that it must not give of a video. A mistake there
 * opens the review, so every driver has to pass this.
 */
import { addressOf } from '@/address'
import { readEdition, readNow, withdraw } from '@/editions'
import { asFriend, checkFriends } from '@/drivers/checkFriends'
import { checkOthers, type OtherVideo } from '@/drivers/checkOthers'
import { findingsOf, must, otherThan, type Finding } from '@/drivers/finding'
import {
  asEither,
  getsNothing as triesAll,
  askAt,
  postWith,
  type Headed,
} from '@/drivers/nothing'
import { WRITES } from '@/gate'
import type { StoredFile } from '@/answers'
import { admit, invite, peopleIn, remove } from '@/people'
import { sectionOf } from '@/section'
import { begin, end } from '@/session'
import { KEYS, randomKey, type ReviewStore } from '@/store'

export interface CheckedPlace {
  /** Where it is, without a slash at the end. */
  address: string
  /** Where earlier versions of it still answer. */
  earlier: readonly string[]
  store: ReviewStore
  /** The video that is tried. */
  name: string
  /** The others that are shown there. */
  others: readonly OtherVideo[]
  /** What the login service could do besides, and must not. */
  closed: readonly string[]
  /** What was published there. */
  edition: string
  title: string
  files: ReadonlyMap<string, StoredFile>
  /** The ids of files that only the director may see. They must not be there. */
  hidden: readonly string[]
  /** Whether nobody uses it, so that the video can be withdrawn. */
  isForTests: boolean
  ask(request: Request): Promise<Response>
}

export const FROM_INSIDE = 'Nobody gets from one video into another'

/** Somebody made up, who is really invited while a check runs. */
interface Visitor {
  email: string
  cookie: string
}

async function letIn(
  store: ReviewStore,
  name: string,
  email: string
): Promise<Visitor> {
  const section = sectionOf(store, name)
  await invite(section, { email, name: 'A check', isDirector: true })
  const proven = {
    ...{ issuer: 'check', id: randomKey(), email, emailVerified: true },
  }
  const seat = await admit(section, proven)
  if (seat === undefined) throw new Error('The invitation did not work')
  const [cookie] = (await begin(store, proven, { [name]: seat })).split(';')
  return { email, cookie }
}

const bytesOf = async (from: Response): Promise<Uint8Array> =>
  new Uint8Array(await from.arrayBuffer())

const same = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length &&
  one.every((byte, index) => byte === other[index])

function checksOf(place: CheckedPlace) {
  const { address, store, name, files, title, edition } = place
  const section = sectionOf(store, name)
  const own = { name, edition, files: [...files.keys()] }
  const ask = askAt(place)
  const post = postWith(ask)
  const below = (path: string) => `/${name}${path}`
  const fileAt = (id: string) => below(addressOf(edition, id))
  const writes = WRITES.map(below)
  const everywhere: readonly string[] = [address, ...place.earlier]

  /** Gives the check a visitor, who is gone afterwards. */
  async function asVisitor(
    run: (visitor: Visitor) => Promise<void>
  ): Promise<void> {
    const email = `${randomKey()}@check.invalid`
    try {
      const visitor = await letIn(store, name, email)
      const { cookie } = visitor
      try {
        await run(visitor)
      } finally {
        await end(store, new Request(address, { headers: { cookie } }))
      }
    } finally {
      if ((await peopleIn(section)).some((one) => one.email === email)) {
        await remove(section, email)
      }
    }
  }

  const getsNothing = (headers: Headed = {}, places = everywhere) =>
    triesAll(ask, own, headers, places)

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
        const [cookieName] = cookie.split('=')
        for (const made of [
          otherThan(cookie),
          `${cookieName}=${randomKey()}`,
          `${cookieName}=`,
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
        const shown = await ask(below('/review.json'), { headers: { cookie } })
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
    'Nobody gets what was not shown': () =>
      asVisitor(async ({ cookie }) => {
        const headers = { cookie }
        const review = await ask(below('/review.json'), { headers })
        const text = await review.text()
        // Their names stay here as well, so the place is not asked for them
        const sent = (await readEdition(section, edition))?.files ?? {}
        for (const id of place.hidden)
          must(!Object.hasOwn(sent, id) && !text.includes(id), `It has ${id}`)
        const answer = await ask(fileAt(`${randomKey()}.mp4`), { headers })
        await answer.body?.cancel()
        must(answer.status === 404, `A made-up file answered ${answer.status}`)
      }),
    'An earlier address lets nobody in': () =>
      asVisitor(async ({ cookie }) => {
        await getsNothing({ cookie }, place.earlier)
        for (const at of place.earlier)
          for (const path of ['/login', ...writes])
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
        await remove(section, email)
        await getsNothing({ cookie })
        // Another account has the same address by now
        const again = await letIn(store, name, email)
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
          for (const path of writes) {
            const { status } = await post(path, headers)
            must([403, 405].includes(status), `${path} answered ${status}`)
          }
        const { status } = await ask(below('/review.json'), {
          headers: { cookie },
        })
        must(status === 200, 'It logged somebody out')
      }),
    'What is not offered is refused': () =>
      asVisitor(async ({ cookie }) => {
        // While comments are open, people write while this runs
        const isOpen = (await readNow(section))?.takesComments === true
        const others: string[] = isOpen ? [KEYS.comments, KEYS.presses] : []
        const kept = async () =>
          (await section.list(''))
            .filter((key) => !others.some((one) => key.startsWith(one)))
            .sort()
            .join()
        const before = await kept()
        for (const path of writes) {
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
      checkFriends({ store, ask, name, earlier: place.earlier }),
    [FROM_INSIDE]: () =>
      asVisitor(({ cookie }) => checkOthers({ ...place, ask, own, cookie })),
    'Nobody on the way keeps a copy': () =>
      asVisitor(({ cookie }) =>
        asFriend({ store, ask, name }, async (friend) => {
          const paths = [
            ...['/', '/videos.json', '/ways.json'],
            ...[below('/'), below('/review.json'), below('')],
            ...own.files.map(fileAt),
          ]
          for (const headers of asEither(cookie))
            for (const path of [...paths, ...friend.paths]) {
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
        await asFriend({ store, ask, name }, async (friend) => {
          await withdraw(section)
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

/** What is wrong with a place, or with `only` a part. Nothing, if it is empty. */
export async function checkPlace(
  place: CheckedPlace,
  only?: readonly string[]
): Promise<readonly Finding[]> {
  const found: Finding[] = []
  for (const [check, run] of checksOf(place))
    if (!only || only.includes(check))
      found.push(...(await findingsOf(check, run)))
  return found
}
