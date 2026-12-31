/** The commands for a review that others can open. */
import { resolve } from 'node:path'
import type { Command } from '@/args'
import type { OnlinePlace, ReviewDriver } from '@/drivers/driver'
import { makeReview } from '@/drivers/local'
import { change, readNow, type Now } from '@/editions'
import { fetchWritten, type Fetched } from '@/fetch'
import { readSettings } from '@/files'
import { linkIn } from '@/links'
import { guard } from '@/guard'
import { keyFileFor, keyFor } from '@/keys'
import { invite, peopleIn, remove } from '@/people'
import { notOurs, publish, takeAway, tryPlace } from '@/publish'
import type { Screener } from '@/screening'
import { otherVideo, titleAt } from '@/whose'

/** What these commands need from the process that runs them. */
export interface Online {
  /** Reads what people wrote before the agent does. */
  screener: Screener
  drivers: readonly ReviewDriver[]
  /** The folder for the keys to the places. */
  keys: string
  /** The built files of the review's pages, by their names. */
  pages: ReadonlyMap<string, string>
}

interface Writing {
  write(text: string): unknown
}

export interface OnlineSurroundings extends Online {
  here: string
  out: Writing
  err: Writing
}

export type Options<Name> = Omit<Extract<Command, { name: Name }>, 'name'>

async function connect(
  folder: string,
  { drivers, keys }: Online,
  site?: string
): Promise<{ place: OnlinePlace; keyFile: string }> {
  const { online } = await readSettings(folder)
  if (!online) {
    throw new Error(
      'review/review.json does not say where to publish. Add "online", as the README of videocontrol-review shows'
    )
  }
  const driver = drivers.find(({ name }) => name === online.driver)
  if (!driver) {
    const names = drivers.map(({ name }) => name).join(', ')
    throw new Error(
      `review/review.json: there is no driver "${online.driver}", only ${names}`
    )
  }
  let keyFile = keys
  const place = await driver.connect(
    site === undefined ? online : { ...online, site },
    (of) => {
      keyFile = keyFileFor(keys, driver.name, of)
      return keyFor(keys, driver.name, of)
    }
  )
  return { place, keyFile }
}

/** The place, and whether something of ours is there. */
async function lookAt(
  folder: string,
  surroundings: OnlineSurroundings
): Promise<{ place: OnlinePlace; isPublished: boolean }> {
  const { place, keyFile } = await connect(folder, surroundings)
  const isPublished = (await place.store.gateThere()) !== undefined
  if (!isPublished && !(await place.isEmpty())) throw notOurs(place, keyFile)
  return { place, isPublished }
}

export async function published(
  { folder }: { folder: string },
  surroundings: OnlineSurroundings
): Promise<OnlinePlace> {
  const { place, isPublished } = await lookAt(
    resolve(surroundings.here, folder),
    surroundings
  )
  if (isPublished) return place
  throw new Error(`Nothing was published at ${place.address} yet`)
}

/** The place, and what holds there. Throws if nothing is shown. */
export async function shownNow(
  options: { folder: string },
  surroundings: OnlineSurroundings
): Promise<{ place: OnlinePlace; now: Now }> {
  const place = await published(options, surroundings)
  const now = await readNow(place.store)
  if (now && now.edition !== null) return { place, now }
  throw new Error(`Nothing is shown at ${place.address}. Publish it first`)
}

/** Brings what was written online. Undefined if the review is only here. */
export async function fetchIfOnline(
  folder: string,
  surroundings: OnlineSurroundings
): Promise<Fetched | undefined> {
  const { online, title } = await readSettings(folder)
  if (!online) return undefined
  const { place, isPublished } = await lookAt(folder, surroundings)
  if (!isPublished) return undefined
  const { screener, err } = surroundings
  const say = (text: string) => err.write(`${text}\n`)
  const other = otherVideo(place, await titleAt(place.store), title)
  if (other !== undefined) {
    say(`${other}. Nothing was fetched`)
    return undefined
  }
  return fetchWritten({ folder, store: place.store, screener, say })
}

/** Lets those who are invited write, or stops it. */
export async function switchComments(
  { on, ...options }: Options<'allow-comments' | 'stop-comments'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { place, now } = await shownNow(options, surroundings)
  const { store, address } = place
  const { out, here } = surroundings
  if (on) {
    const places = await guard(resolve(here, options.folder))
    out.write(
      `There are rules for Claude Code now, so that it takes no comment for an order. They hold only if it was started in ${places.join(' or ')}\n`
    )
  }
  if (!(await change(store, now.number, { ...now, takesComments: on }))) {
    throw new Error('It was changed from elsewhere meanwhile. Try it again')
  }
  out.write(
    on
      ? `Those who are invited can write at ${address} now\n`
      : `Nobody can write at ${address} now. What was written is kept\n`
  )
}

export async function publishReview(
  { folder: named }: Options<'publish'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { here, out, err, pages } = surroundings
  const folder = resolve(here, named)
  const connected = await connect(folder, surroundings)
  err.write('Reading the video and its stills\n')
  const done = await publish({
    ...{ ...connected, described: await makeReview(folder), pages },
    say: (text) => err.write(`${text}\n`),
  })
  out.write(`${done}\n`)
}

export async function withdrawReview(
  options: Options<'withdraw'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { store, address } = await published(options, surroundings)
  const hadLink = (await linkIn(store)) !== undefined
  await takeAway(store)
  surroundings.out.write(
    `Nobody sees anything at ${address} any more. Those who were invited still are, for the next time${hadLink ? '. The link for friends has ended, and publishing does not bring it back' : ''}\n`
  )
}

export async function invitePerson(
  { email, person, isDirector, ...options }: Options<'invite'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { store, address } = await published(options, surroundings)
  await invite(store, { email, name: person, isDirector })
  surroundings.out.write(
    `${person} is invited as ${email}. Nothing was sent: give them the address ${address}\n`
  )
}

export async function listPeople(
  options: Options<'people'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { store } = await published(options, surroundings)
  const people = await peopleIn(store)
  const width = (of: 'name' | 'email') =>
    Math.max(...people.map((one) => one[of].length))
  const lines = people.map(({ name, email, account, isDirector }) =>
    [
      name.padEnd(width('name')),
      email.padEnd(width('email')),
      `${account ? 'has logged in' : 'has not logged in yet'}${isDirector ? ', directs' : ''}`,
    ].join('  ')
  )
  const link = await linkIn(store)
  const friends = link
    ? `\nWhoever has the link for friends can watch version ${link.version}`
    : ''
  surroundings.out.write(
    `${lines.join('\n') || 'Nobody is invited'}${friends}\n`
  )
}

export async function removePerson(
  { email, ...options }: Options<'remove'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { store } = await published(options, surroundings)
  await remove(store, email)
  surroundings.out.write(`${email} is shut out\n`)
}

export async function testDriver(
  { folder, site }: Options<'test-driver'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { here, out, err, pages } = surroundings
  const connected = await connect(resolve(here, folder), surroundings, site)
  const say = (text: string) => err.write(`${text}\n`)
  await tryPlace({ ...connected, pages, say })
  out.write(
    `Trying everything at ${connected.place.address} found nothing wrong\n`
  )
}
