/** The commands for a review that others can open. */
import { resolve } from 'node:path'
import type { Command } from '@/args'
import type { ReviewDriver } from '@/drivers/driver'
import { makeReview } from '@/drivers/local'
import { change, readNow } from '@/editions'
import { fetchWritten, type Fetched } from '@/fetch'
import { readPlace, readSettings } from '@/files'
import { linkIn } from '@/links'
import { guard } from '@/guard'
import { keyFileFor, keyFor } from '@/keys'
import { invite, peopleIn, remove } from '@/people'
import { notOurs, publish, takeAway, tryPlace, type Connected } from '@/publish'
import type { Screener } from '@/screening'
import { sectionOf } from '@/section'
import { listed } from '@/trial'
import { namesIn, videosIn } from '@/videos'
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
): Promise<Connected & { title: string }> {
  const { online, title } = await readSettings(folder)
  if (!online) {
    throw new Error(
      'review/review.json does not say where to publish. Add "online", as the README of videocontrol-review shows'
    )
  }
  const settings = await readPlace(folder, online)
  const driver = drivers.find(({ name }) => name === settings.driver)
  if (!driver) {
    const names = drivers.map(({ name }) => name).join(', ')
    throw new Error(
      `${online.place}: there is no driver "${settings.driver}", only ${names}`
    )
  }
  let keyFile = keys
  const place = await driver.connect(
    site === undefined ? settings : { ...settings, site },
    (of) => {
      keyFile = keyFileFor(keys, driver.name, of)
      return keyFor(keys, driver.name, of)
    }
  )
  const name = online.video
  return {
    ...{ place, keyFile, name, title },
    section: sectionOf(place.store, name),
    address: `${place.address}/${name}`,
  }
}

/** The video at its place, and what holds there. */
async function lookAt(folder: string, surroundings: OnlineSurroundings) {
  const connected = await connect(folder, surroundings)
  const { place, keyFile, section, address, title } = connected
  const isOurs = (await place.store.gateThere()) !== undefined
  if (!isOurs && !(await place.isEmpty())) throw notOurs(place, keyFile)
  const now = isOurs ? await readNow(section) : undefined
  /** What to say if the name belongs to another video. */
  const other = now && otherVideo({ address }, await titleAt(section), title)
  return { ...connected, isOurs, now, other }
}

const nothingAt = (address: string): Error =>
  new Error(`Nothing was published at ${address} yet`)

/** The video, whatever its title. Throws if none was ever published. */
async function publishedAs(
  { folder }: { folder: string },
  surroundings: OnlineSurroundings
) {
  const { now, ...video } = await lookAt(
    resolve(surroundings.here, folder),
    surroundings
  )
  if (now) return { ...video, now }
  throw nothingAt(video.address)
}

export async function published(
  options: { folder: string },
  surroundings: OnlineSurroundings
) {
  const { other, ...video } = await publishedAs(options, surroundings)
  if (other === undefined) return video
  throw new Error(`${other}. Publish this one first`)
}

/** The same. Throws if it is not shown at the moment. */
export async function shownNow(
  options: { folder: string },
  surroundings: OnlineSurroundings
) {
  const video = await published(options, surroundings)
  if (video.now.edition !== null) return video
  throw new Error(`Nothing is shown at ${video.address}. Publish it first`)
}

/** Brings what was written online. Undefined if the review is only here. */
export async function fetchIfOnline(
  folder: string,
  surroundings: OnlineSurroundings
): Promise<Fetched | undefined> {
  if (!(await readSettings(folder)).online) return undefined
  const { section, now, other } = await lookAt(folder, surroundings)
  if (!now) return undefined
  const { screener, err } = surroundings
  const say = (text: string) => err.write(`${text}\n`)
  if (other !== undefined) {
    say(`${other}. Nothing was fetched`)
    return undefined
  }
  return fetchWritten({ folder, store: section, screener, say })
}

/** Lets those who are invited write, or stops it. */
export async function switchComments(
  { on, ...options }: Options<'allow-comments' | 'stop-comments'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { section, address, now } = await shownNow(options, surroundings)
  const { out, here } = surroundings
  if (on) {
    const places = await guard(resolve(here, options.folder))
    out.write(
      `There are rules for Claude Code now, so that it takes no comment for an order. They hold only if it was started in ${places.join(' or ')}\n`
    )
  }
  if (!(await change(section, now.number, { ...now, takesComments: on }))) {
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
  { everything, ...options }: Options<'withdraw'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  if (everything) return withdrawAll(options, surroundings)
  const { section, address } = await publishedAs(options, surroundings)
  const hadLink = (await linkIn(section)) !== undefined
  await takeAway(section)
  surroundings.out.write(
    `Nobody sees anything at ${address} any more. Those who were invited still are, for the next time${hadLink ? '. The link for friends has ended, and publishing does not bring it back' : ''}\n`
  )
}

/** Goes on with the others if one of them cannot be closed. */
async function withdrawAll(
  { folder }: { folder: string },
  surroundings: OnlineSurroundings
): Promise<void> {
  const { place, isOurs } = await lookAt(
    resolve(surroundings.here, folder),
    surroundings
  )
  const { store, address } = place
  if (!isOurs) throw nothingAt(address)
  const shown = await videosIn(store)
  const done = await Promise.allSettled(
    (await namesIn(store)).map((name) => takeAway(sectionOf(store, name)))
  )
  const broken = done.find((one) => one.status === 'rejected')
  if (broken) {
    const left = await videosIn(store)
    throw new Error(
      `Not everything at ${address} was closed. ${left.length === 0 ? 'Nobody sees any video, but something of them is still there' : `${listed(left)} can still be seen`}. Run it again: ${broken.reason}`
    )
  }
  surroundings.out.write(
    `Nobody sees anything at ${address} any more. ${shown.length === 0 ? 'No video was shown there' : `It was taken offline: ${listed(shown)}`}. Those who were invited still are, and all links for friends have ended\n`
  )
}

export async function invitePerson(
  { email, person, isDirector, ...options }: Options<'invite'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { section, address } = await published(options, surroundings)
  await invite(section, { email, name: person, isDirector })
  surroundings.out.write(
    `${person} is invited as ${email}. Nothing was sent: give them the address ${address}\n`
  )
}

export async function listPeople(
  options: Options<'people'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { section } = await published(options, surroundings)
  const people = await peopleIn(section)
  const width = (of: 'name' | 'email') =>
    Math.max(...people.map((one) => one[of].length))
  const lines = people.map(({ name, email, account, isDirector }) =>
    [
      name.padEnd(width('name')),
      email.padEnd(width('email')),
      `${account ? 'has logged in' : 'has not logged in yet'}${isDirector ? ', directs' : ''}`,
    ].join('  ')
  )
  const link = await linkIn(section)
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
  const { section } = await published(options, surroundings)
  await remove(section, email)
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
