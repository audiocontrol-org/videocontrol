/** Puts a review online, step by step. Nothing is shown before it was tried. */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { atOnce } from '@/atOnce'
import { checkPlace } from '@/drivers/check'
import { checkStore } from '@/drivers/checkStore'
import type { OnlinePlace } from '@/drivers/driver'
import type { Finding } from '@/drivers/finding'
import {
  change,
  PIECE,
  readEdition,
  readNow,
  withdraw,
  type Now,
} from '@/editions'
import { pageKey } from '@/pagesIn'
import { putReview } from '@/put'
import type { Described } from '@/review'
import { KEYS, type ReviewStore } from '@/store'
import type { Review } from '@/view'

type Files = ReadonlyMap<string, string>
type Say = (text: string) => void

export interface Publishing {
  place: OnlinePlace
  /** The files of the review's own pages, by their names. */
  pages: Files
  say: Say
}

/** How many requests are under way at the same moment. */
const MOST = 6

const OVERTAKEN =
  'It was withdrawn or published from elsewhere meanwhile, so nothing of this was shown'

const TRIAL: Review = {
  ...{ title: 'A trial of this place', stage: 'Trial', length: 1 },
  ...{ video: undefined, acts: [], map: [], openings: [], agreed: [] },
  ...{ documents: [], assets: [], questions: [], rounds: [], lockable: [] },
  ...{ entry: 0, edition: null },
}

async function clear(store: ReviewStore, prefix: string, keep: RegExp) {
  const keys = (await store.list(prefix)).filter((key) => !keep.test(key))
  await atOnce(keys, MOST, (key) => store.delete(key))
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

const bytesOf = async (
  files: Files,
  ids: readonly string[]
): Promise<ReadonlyMap<string, Uint8Array>> =>
  new Map(
    await Promise.all(
      ids.map(
        async (id) =>
          [id, new Uint8Array(await readFile(files.get(id) ?? ''))] as const
      )
    )
  )

/** Closes the place if anything was found, whoever has changed it last. */
async function closeIf(
  found: readonly Finding[],
  { store }: OnlinePlace
): Promise<void> {
  if (found.length === 0) return
  await withdraw(store)
  const list = found.map(({ check, problem }) => `- ${check}: ${problem}`)
  throw new Error(
    `This place is not safe, so it was closed\n${list.join('\n')}`
  )
}

const notReady = (missing: readonly string[]): Error =>
  new Error(
    `Nobody could log in yet:\n${missing.map((one) => `- ${one}`).join('\n')}`
  )

async function mustChange(
  store: ReviewStore,
  seen: number,
  to: Omit<Now, 'number'>
): Promise<number> {
  if (!(await change(store, seen, to))) throw new Error(OVERTAKEN)
  return seen + 1
}

/** Closes the place if a stranger gets anything of the trial. */
async function tryToGetIn(
  { place, say }: Publishing,
  trial: { edition: string; bytes: Uint8Array; isUsed: boolean }
): Promise<void> {
  const { edition, bytes, isUsed } = trial
  const { store, address, closed, ask } = place
  say('Trying to get in without an invitation')
  const found = [
    ...(await checkStore(store)),
    ...(await checkPlace({
      ...{ address, earlier: await place.earlier(), store, closed, ask },
      ...{ edition, title: TRIAL.title },
      files: new Map([['video.mp4', bytes]]),
      // This also withdraws, which would log people out
      isForTests: !isUsed,
    })),
  ]
  await closeIf(found, place)
}

/** Shows something made up, and tries to get at it. */
async function tryWithTrial(
  publishing: Publishing,
  before: Now | undefined
): Promise<number> {
  const { place } = publishing
  const { store, gate } = place
  const folder = await mkdtemp(join(tmpdir(), 'videocontrol-trial-'))
  try {
    const film = join(folder, 'video.mp4')
    // It is no video, but nobody plays it
    const bytes = Uint8Array.from({ length: PIECE + 9 }, (_, at) => at % 251)
    await writeFile(film, bytes)
    const files = new Map([['video.mp4', film]])
    const edition = await putReview(store, { review: TRIAL, files })
    const closed = { gate, takesComments: false }
    const shown = before?.edition ?? null
    const number = await mustChange(store, before?.number ?? 0, {
      ...{ ...closed, edition, before: shown },
    })
    // Changes nothing if somebody closed the place meanwhile
    const putBack = async () => {
      if (shown === null) return withdraw(store)
      const { before: earlier } = before ?? { before: null }
      await mustChange(store, number, {
        ...{ ...closed, edition: shown, before: earlier },
      })
    }
    let missing: readonly string[]
    try {
      missing = await place.missingForLogin()
      if (missing.length === 0) {
        await tryToGetIn(publishing, { edition, bytes, isUsed: shown !== null })
      }
    } catch (error) {
      // The first problem is the one to tell
      await putBack().catch(() => undefined)
      throw error
    }
    await putBack()
    if (missing.length > 0) throw notReady(missing)
    return (await readNow(store))?.number ?? 0
  } finally {
    await rm(folder, { recursive: true })
  }
}

/** The title of what is shown. Undefined if nothing is. */
async function titleAt(store: ReviewStore): Promise<string | undefined> {
  const edition = (await readNow(store))?.edition ?? null
  return edition === null
    ? undefined
    : (await readEdition(store, edition))?.review.title
}

/** What people see at a place after something went wrong. */
async function seenAt({ store }: OnlinePlace): Promise<string> {
  try {
    const there = await store.gateThere()
    if (there === undefined) return 'Nothing was changed there'
    const title = await titleAt(store)
    if (title === TRIAL.title) return 'Only a trial without your video is there'
    return title === undefined || (await readNow(store))?.gate !== there
      ? 'Nobody sees anything there now'
      : 'People still see what was there before'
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

/** What holds at a place. Throws if it belongs to something else. */
async function nowAt({ store, address, isEmpty }: OnlinePlace) {
  if ((await store.gateThere()) !== undefined) {
    // Left there by a trial that broke off
    if ((await titleAt(store)) === TRIAL.title) await withdraw(store)
    return readNow(store)
  }
  if (await isEmpty()) return undefined
  throw new Error(
    `Something else is at ${address}, or a review that was published from another computer: it does not know the key that is kept here. Name another site, or bring the key from there`
  )
}

/** Installs the gate that belongs to this program, and its pages. */
async function installAt({ place, pages, say }: Publishing): Promise<void> {
  const { store, gate } = place
  if ((await store.gateThere()) !== gate) {
    say(`Installing the login at ${place.address}`)
    await place.install()
  }
  await atOnce([...pages], MOST, async ([name, path]) => {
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
  const { place } = publishing
  const now = await nowAt(place)
  if (now?.edition != null) {
    throw new Error(
      `A review is shown at ${place.address}. Trying everything would withdraw it, so use a site that nobody needs, or withdraw it first`
    )
  }
  await installAt(publishing)
  await tryWithTrial(publishing, now)
  await clearOld(place.store)
}

type Whole = Publishing & { described: Pick<Described, 'review' | 'files'> }

/**
 * Shows a review instead of the one before, and returns what to say about it. If
 * it fails, the error says what people see.
 */
export const publish = (whole: Whole): Promise<string> =>
  tellingWhatIsSeen(whole.place, () => publishNow(whole))

async function publishNow({
  described: { review, files },
  ...publishing
}: Whole): Promise<string> {
  const { place, say } = publishing
  const { store, gate, address } = place
  const now = await nowAt(place)
  const shown = now?.edition ?? null
  const title = shown === null ? undefined : await titleAt(store)
  if (title !== undefined && title !== review.title) {
    throw new Error(
      `${address} shows "${title}", and this is "${review.title}". Name another site, or withdraw that one first`
    )
  }
  let number = now?.number ?? 0
  if (now?.gate !== gate) {
    await installAt(publishing)
    number = await tryWithTrial(publishing, now)
  } else {
    const missing = await place.missingForLogin()
    if (missing.length > 0) throw notReady(missing)
  }

  say('Uploading the review')
  const edition = await putReview(store, { review, files })
  await mustChange(store, number, {
    ...{ edition, before: shown, gate, takesComments: false },
  })
  say('Trying once more to get in without an invitation')
  // The video, and some of the pictures: all go the same way
  const some = [...files.keys()].slice(0, 3)
  await closeIf(
    await checkPlace({
      ...{ address, earlier: await place.earlier(), store },
      ...{ closed: place.closed, edition, title: review.title },
      files: await bytesOf(files, some),
      ...{ isForTests: false, ask: place.ask },
    }),
    place
  )
  await clearOld(store)
  const sizes: Record<string, number> =
    (await readEdition(store, edition))?.files ?? {}
  const size = Object.values(sizes).reduce((sum, one) => sum + one, 0)
  const video = review.video ? `version ${review.video.version}` : 'no video'
  return `"${review.title}" is online, with ${video}, ${sizeOf(size)}: ${address}\nOnly those who are invited can see it`
}

/** Closes the review first, and deletes it then. Those invited stay so. */
export async function takeAway(store: ReviewStore): Promise<void> {
  await withdraw(store)
  await clearOld(store)
}
