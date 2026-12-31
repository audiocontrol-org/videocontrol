/** Tries to get from one video at a place into the others. */
import { z } from 'zod'
import { addressOf } from '@/address'
import { asFriend } from '@/drivers/checkFriends'
import { must } from '@/drivers/finding'
import {
  asEither,
  cannotOpen,
  postWith,
  WRITES,
  type Ask,
  type Target,
} from '@/drivers/nothing'
import { randomKey } from '@/hash'
import { sectionOf } from '@/section'
import type { ReviewStore } from '@/store'
import type { Sent } from '@/view'

const listShape = z.object({ videos: z.array(z.object({ name: z.string() })) })

export interface OtherVideo extends Target {
  title: string
}

/** Nobody but whoever is invited gets anything of these videos. */
export async function strangersCannotOpen(
  ask: Ask,
  others: readonly OtherVideo[]
): Promise<void> {
  for (const other of others) await cannotOpen(ask, other, {})
}

export interface FromInside {
  store: ReviewStore
  ask: Ask
  address: string
  /** The video that somebody is invited to, and what they send with it. */
  own: Target
  cookie: string
  others: readonly OtherVideo[]
  /** Whether nobody else uses the place, so that something can be written. */
  isForTests: boolean
}

export async function checkOthers({
  store,
  ask,
  address,
  own,
  cookie,
  others,
  isForTests,
}: FromInside): Promise<void> {
  const headers = { cookie, origin: address }
  const post = postWith(ask)
  const list = await ask('/videos.json', { headers: { cookie } })
  // Titles tell nothing, because two videos can have the same
  if (list.ok)
    must(
      listShape
        .parse(await list.json())
        .videos.every(({ name }) => name === own.name),
      'The list has a video of others'
    )
  // While a new gate is tried, there is none
  else
    must(
      isForTests && list.status === 401,
      `/videos.json answered ${list.status}`
    )

  for (const other of others) {
    for (const headers of asEither(cookie))
      await cannotOpen(ask, other, headers)
    // Its files below the name of the own video
    for (const id of other.files) {
      const path = `/${own.name}${addressOf(other.edition, id)}`
      const { status } = await ask(path, { headers: { cookie } })
      must(status === 404, `${path} answered ${status}`)
    }

    const section = sectionOf(store, other.name)
    const before = isForTests ? await section.list('') : []
    const about: Pick<Sent, 'about' | 'kind' | 'option' | 'text'> = {
      ...{ about: { type: 'video' }, kind: 'like', option: null, text: '' },
    }
    const comment = (edition: string): Sent => ({
      ...{ ...about, version: null, edition, key: randomKey() },
    })
    for (const path of WRITES) {
      const { status } = await post(
        `/${other.name}${path}`,
        headers,
        path === '/comments' ? comment(other.edition) : {}
      )
      must(status === 401, `/${other.name}${path} answered ${status}`)
    }
    if (isForTests) {
      // What is written about the own video belongs there, and nowhere else
      const { status } = await post(
        `/${own.name}/comments`,
        headers,
        comment(own.edition)
      )
      must(
        [200, 405].includes(status),
        `/${own.name}/comments answered ${status}`
      )
      must(
        (await section.list('')).join() === before.join(),
        'Something was written about another video'
      )
    }
    await asFriend({ store, ask, name: own.name }, (friend) =>
      friend.getsNothing({ name: other.name })
    )
  }
}
