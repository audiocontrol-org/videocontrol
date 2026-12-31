/** Puts a review online, step by step. Nothing is shown before it was tried. */
import { readFile } from 'node:fs/promises'
import { atOnce } from '@/atOnce'
import type { OnlinePlace } from '@/drivers/driver'
import { fileAt } from '@/drivers/local'
import { readEdition, readNow, withdraw } from '@/editions'
import { pageKey } from '@/pagesIn'
import { putReview } from '@/put'
import type { Described } from '@/review'
import { KEYS, type ReviewStore } from '@/store'
import type { Review } from '@/view'
import { belongTo } from '@/whose'
import {
  closeIfOpen,
  mustChange,
  notReady,
  TRIAL,
  tryPlaceWithTrial,
  wasTried,
} from '@/trial'

type Files = ReadonlyMap<string, string>
type Say = (text: string) => void

export interface Publishing {
  place: OnlinePlace
  /** The files of the review's own pages, by their names. */
  pages: Files
  /** Where the key to the place is kept. */
  keyFile: string
  say: Say
}

async function clear(store: ReviewStore, prefix: string, keep: RegExp) {
  const keys = (await store.list(prefix)).filter((key) => !keep.test(key))
  await atOnce(keys, (key) => store.delete(key))
}

/** Removes all editions and pages that nobody can see any more. */
async function clearOld(store: ReviewStore): Promise<void> {
  const now = await readNow(store)
  const kept = [now?.edition, now?.before].filter((one) => one != null)
  const beginning = (prefix: string, ids: readonly string[]) =>
    // Without an id nothing is kept
    new RegExp(`^${prefix}(${ids.join('|') || '(?!)'})/`)
  await clear(store, KEYS.editions, beginning(KEYS.editions, kept))
  if (now) await clear(store, KEYS.gates, beginning(KEYS.gates, [now.gate]))
}

/** The video, and some of the pictures: all go the same way. */
const someOf = async (files: Files) =>
  new Map(
    await Promise.all(
      [...files].slice(0, 3).map(async ([id, path]) => {
        const file = await fileAt(path)
        if (!file) throw new Error(`${path} is gone`)
        return [id, file] as const
      })
    )
  )

/** What is shown. Undefined if nothing is. */
async function shownAt(store: ReviewStore) {
  const edition = (await readNow(store))?.edition ?? null
  return edition === null
    ? undefined
    : (await readEdition(store, edition))?.review
}

const versionOf = ({ video }: Review): string =>
  video ? `version ${video.version}` : 'no video'

/** What people see at a place after something went wrong. */
async function seenAt({ store }: OnlinePlace): Promise<string> {
  try {
    const there = await store.gateThere()
    if (there === undefined) return 'Nothing was changed there'
    const review = await shownAt(store)
    if (!review || (await readNow(store))?.gate !== there) {
      return 'Nobody sees anything there now'
    }
    return review.title === TRIAL.title
      ? 'Only a trial without your video is there'
      : `People see "${review.title}" there, with ${versionOf(review)}`
  } catch {
    return 'It is not known what people see there now. "withdraw" closes it'
  }
}

/** Adds what people see now to whatever goes wrong. */
async function tellingWhatIsSeen<Result>(
  place: OnlinePlace,
  run: () => Promise<Result>
): Promise<Result> {
  try {
    return await run()
  } catch (error) {
    const problem = error instanceof Error ? error.message : String(error)
    throw new Error(`${problem}\n${await seenAt(place)}`, { cause: error })
  }
}

/** Without the key nobody can change or close a review from here. */
export const notOurs = ({ address }: OnlinePlace, keyFile: string): Error =>
  new Error(
    `What is at ${address} does not know the key in ${keyFile}. If you published from another computer, copy that file from there. If the key is lost, delete the site at Netlify to close the review. If it is something else, name another site`
  )

/** What holds at a place. Throws if it belongs to something else. */
async function nowAt({ place, keyFile }: Publishing) {
  const { store } = place
  if ((await store.gateThere()) !== undefined) {
    // Left there by a trial that broke off
    if ((await shownAt(store))?.title === TRIAL.title) await withdraw(store)
    return readNow(store)
  }
  if (await place.isEmpty()) return undefined
  throw notOurs(place, keyFile)
}

/** Installs the gate that belongs to this program, and its pages. */
async function installAt({ place, pages, say }: Publishing): Promise<void> {
  const { store, gate } = place
  if ((await store.gateThere()) !== gate) {
    say(`Installing the login at ${place.address}`)
    await place.install()
  }
  await atOnce([...pages], async ([name, path]) => {
    // It is there already if an earlier try broke off
    await store.set(pageKey(gate, name), await readFile(path), null)
  })
}

const sizeOf = (bytes: number): string =>
  `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Tries a place that nobody uses, and leaves it closed. */
export const tryPlace = (publishing: Publishing): Promise<void> =>
  tellingWhatIsSeen(publishing.place, () => tryNow(publishing))

async function tryNow(publishing: Publishing): Promise<void> {
  const { place, say } = publishing
  const now = await nowAt(publishing)
  if (now?.edition != null) {
    throw new Error(
      `A review is shown at ${place.address}. Trying everything would withdraw it, so use a site that nobody needs, or withdraw it first`
    )
  }
  await installAt(publishing)
  say('Trying to get in without an invitation')
  await tryPlaceWithTrial(place, now)
  await clearOld(place.store)
}

type Whole = Publishing & { described: Pick<Described, 'review' | 'files'> }

/**
 * Shows a review instead of the one before, and returns what to say about it. If
 * it fails, the error says what people see.
 */
export const publish = (whole: Whole): Promise<string> =>
  tellingWhatIsSeen(whole.place, () => publishNow(whole))

async function ready(store: ReviewStore) {
  const now = await readNow(store)
  if (now) return now
  throw new Error('The place has forgotten that it was tried')
}

async function publishNow({
  described: { review, files },
  ...publishing
}: Whole): Promise<string> {
  const { place, say } = publishing
  const { store, gate, address } = place
  const now = await nowAt(publishing)
  const shown = now?.edition ?? null
  const title = shown === null ? undefined : (await shownAt(store))?.title
  if (title !== undefined && title !== review.title) {
    throw new Error(
      `${address} shows "${title}", and this is "${review.title}". Name another site, or withdraw that one first`
    )
  }
  if (now?.gate !== gate || !(await wasTried(place))) {
    await installAt(publishing)
    say('Trying to get in without an invitation')
    await tryPlaceWithTrial(place, now)
  } else {
    const missing = await place.missingForLogin()
    if (missing.length > 0) throw notReady(missing)
  }
  // A new version does not end what people are talking about
  const { number, edition: before, takesComments } = await ready(store)

  await belongTo(store, review.title)
  say('Uploading the review')
  // All that could go wrong comes before the review is shown
  const looked = { earlier: await place.earlier(), files: await someOf(files) }
  const edition = await putReview(store, { review, files })
  await mustChange(store, number, {
    ...{ edition, before, gate, takesComments },
  })
  say('Trying once more to get in without an invitation')
  await closeIfOpen(place, { ...looked, edition, title: review.title })
  await clearOld(store)
  const sizes: Record<string, number> =
    (await readEdition(store, edition))?.files ?? {}
  const size = Object.values(sizes).reduce((sum, one) => sum + one, 0)
  return `"${review.title}" is online, with ${versionOf(review)}, ${sizeOf(size)}: ${address}\nOnly those who are invited can see it`
}

/** Closes the review first, and deletes it then. Those invited stay so. */
export async function takeAway(store: ReviewStore): Promise<void> {
  await withdraw(store)
  await clearOld(store)
}
