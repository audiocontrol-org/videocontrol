/** The commands for a review that others can open. */
import { resolve } from 'node:path'
import type { Command } from '@/args'
import type { OnlinePlace, ReviewDriver } from '@/drivers/driver'
import { makeReview } from '@/drivers/local'
import { readSettings } from '@/files'
import { keyFileFor, keyFor } from '@/keys'
import { invite, peopleIn, remove } from '@/people'
import { notOurs, publish, takeAway, tryPlace } from '@/publish'

/** What these commands need from the process that runs them. */
export interface Online {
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

type Options<Name> = Omit<Extract<Command, { name: Name }>, 'name'>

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

/** The place, if there is something of ours. */
async function published(
  { folder }: { folder: string },
  surroundings: OnlineSurroundings
): Promise<OnlinePlace> {
  const { place, keyFile } = await connect(
    resolve(surroundings.here, folder),
    surroundings
  )
  if ((await place.store.gateThere()) !== undefined) return place
  if (!(await place.isEmpty())) throw notOurs(place, keyFile)
  throw new Error(`Nothing was published at ${place.address} yet`)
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
  await takeAway(store)
  surroundings.out.write(
    `Nobody sees anything at ${address} any more. Those who were invited still are, for the next time\n`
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
  surroundings.out.write(`${lines.join('\n') || 'Nobody is invited'}\n`)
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
