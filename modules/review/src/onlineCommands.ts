/** The commands for a review that others can open. */
import { resolve } from 'node:path'
import { errorMessage } from '@videocontrol/video-core'
import type { Command } from '@/args'
import type { ReviewDriver } from '@/drivers/driver'
import type { FilesDriver } from '@/drivers/files'
import { makeReview } from '@/drivers/local'
import { change, readNow } from '@/editions'
import { fetchWritten, type Fetched } from '@/fetch'
import { readPlace, readSettings } from '@/files'
import { FILM, linkIds, linkIn } from '@/links'
import { guard } from '@/guard'
import { keyFileFor, keyFor } from '@/keys'
import { invite, peopleIn, remove } from '@/people'
import { notOurs, publish, takeAway, tryPlace, type Connected } from '@/publish'
import { toSend } from '@/scraps'
import type { Screener } from '@/screening'
import { sectionOf } from '@/section'
import { closeSite } from '@/site'
import { fileToSend, filmsToSend } from '@/smaller'
import { listed } from '@/trial'
import { namesIn } from '@/videos'
import { otherVideo, titleAt } from '@/whose'

/** What these commands need from the process that runs them. */
export interface Online {
  /** Reads what people wrote before the agent does. */
  screener: Screener
  drivers: readonly ReviewDriver[]
  filesDrivers: readonly FilesDriver[]
  /** The folder for the keys to the places, and to those for files. */
  keys: string
  /** The built files of the review's pages, by their names. */
  pages: ReadonlyMap<string, string>
}

interface Writing {
  write(text: string): unknown
}

/** Tells a person something, on a line of its own. */
export const lineTo =
  (out: Writing) =>
  (text: string): void => {
    out.write(`${text}\n`)
  }

export interface OnlineSurroundings extends Online {
  here: string
  out: Writing
  err: Writing
}

export type Options<Name> = Omit<Extract<Command, { name: Name }>, 'name'>

/** Finds a driver by the name that the description of a place has for it. */
function named<Driver extends { name: string }>(
  drivers: readonly Driver[],
  wanted: string,
  what: string
): Driver {
  const driver = drivers.find(({ name }) => name === wanted)
  if (driver) return driver
  const names = drivers.map(({ name }) => name).join(', ')
  throw new Error(`${what} "${wanted}", only ${names}`)
}

async function connect(
  folder: string,
  { drivers, filesDrivers, keys }: Online,
  site?: string
): Promise<Connected & { title: string; smaller?: boolean }> {
  const { online, title } = await readSettings(folder)
  if (!online) {
    throw new Error(
      'review/review.json does not say where to publish. Add "online", as the README of videocontrol-review shows'
    )
  }
  const { files: to, ...settings } = await readPlace(folder, online)
  const none = `${online.place}: there is no driver`
  const driver = named(drivers, settings.driver, none)
  const files =
    to && named(filesDrivers, to.at, `${none} for files`).connect(to, keys)
  let keyFile = keys
  const place = await driver.connect(
    site === undefined ? settings : { ...settings, site },
    (of) => {
      keyFile = keyFileFor(keys, driver.name, of)
      return keyFor(keys, driver.name, of)
    },
    files?.address
  )
  const { video: name, smaller } = online
  return {
    ...{ place, files, keyFile, name, title, smaller },
    section: sectionOf(place.store, name),
    address: `${place.address}/${name}`,
  }
}

/** The place of a video, and whether anything of ours is there. */
async function reach(folder: string, surroundings: OnlineSurroundings) {
  const connected = await connect(
    resolve(surroundings.here, folder),
    surroundings
  )
  const { place, keyFile } = connected
  const isOurs = (await place.store.gateThere()) !== undefined
  if (!isOurs && !(await place.isEmpty())) throw notOurs(place, keyFile)
  return { ...connected, isOurs }
}

/** The video at its place, and what holds there. */
async function lookAt(folder: string, surroundings: OnlineSurroundings) {
  const { isOurs, ...connected } = await reach(folder, surroundings)
  const { section, address, title } = connected
  const now = isOurs ? await readNow(section) : undefined
  /** What to say if the name belongs to another video. */
  const other = now && otherVideo({ address }, await titleAt(section), title)
  return { ...connected, now, other }
}

const nothingAt = (address: string): Error =>
  new Error(`Nothing was published at ${address} yet`)

/** Throws if it was never published. */
export async function published(
  { folder }: { folder: string },
  surroundings: OnlineSurroundings
) {
  const { now, other, ...video } = await lookAt(folder, surroundings)
  if (!now) throw nothingAt(video.address)
  if (other === undefined) return { ...video, now }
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
  const say = lineTo(err)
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
  const say = lineTo(err)
  say('Reading the video and its stills')
  const { review, shown, ...described } = await makeReview(folder)
  // No copy is made of what stays here
  const sent = toSend({ review, files: described.files })
  if (sent.missing.length > 0) {
    say(
      `Not on this computer, so nobody sees it online: ${listed(sent.missing.map((title) => ({ title })))}`
    )
  }
  const films = await filmsToSend(connected, sent.files, say)
  const files = new Map([...described.files, ...films])
  if (shown) {
    const { version, video } = shown
    const kept = { version: version.name, video }
    files.set(FILM, await fileToSend(connected, kept, say))
  }
  const done = await publish({
    ...{ ...connected, described: { review, files }, pages, say },
  })
  out.write(`${done}\n`)
}

export async function withdrawReview(
  { everything, folder }: Options<'withdraw'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  if (everything) return withdrawAll(folder, surroundings)
  const { section, address, isOurs, files } = await reach(folder, surroundings)
  // Whatever else is there or is broken must not keep it online
  if (!isOurs || !(await readNow(section))) throw nothingAt(address)
  const hadLink = (await linkIds(section)).length > 0
  await takeAway(section, files)
  surroundings.out.write(
    `Nobody sees anything at ${address} any more. Those who were invited still are, for the next time${hadLink ? '. The link for friends has ended, and publishing does not bring it back' : ''}\n`
  )
}

/** Goes on with the others if one of them cannot be closed. */
async function withdrawAll(
  folder: string,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { place, isOurs, files } = await reach(folder, surroundings)
  const { store, address } = place
  if (!isOurs) throw nothingAt(address)
  const done = await Promise.allSettled(
    (await namesIn(store)).map(async (name) => {
      const section = sectionOf(store, name)
      const [now, title] = await Promise.all([
        readNow(section),
        // One without a title is taken offline as well
        titleAt(section).catch(() => undefined),
      ])
      await takeAway(section, files)
      return now?.edition == null ? [] : [{ title: title ?? name }]
    })
  )
  const broken = done.find((one) => one.status === 'rejected')
  if (broken) {
    // Then nothing is shown either, whatever is left of it
    const problem = errorMessage(broken.reason)
    try {
      await closeSite(store)
    } catch (error) {
      throw new Error(
        `Not everything at ${address} was closed, so people may still see something. Run it again: ${errorMessage(error)}`,
        { cause: error }
      )
    }
    throw new Error(
      `Not every video at ${address} could be taken away, so the whole place was closed. Nobody sees anything there until the next "publish". Before that, run this again: ${problem}`
    )
  }
  const shown = done.flatMap((one) =>
    one.status === 'fulfilled' ? one.value : []
  )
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
  const say = lineTo(err)
  await tryPlace({ ...connected, pages, say })
  out.write(
    `Trying everything at ${connected.place.address} found nothing wrong\n`
  )
}
