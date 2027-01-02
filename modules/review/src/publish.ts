/** Puts a video online, step by step. Nothing is shown before it was tried. */
import { readFile } from 'node:fs/promises'
import { atOnce } from '@/atOnce'
import { clearOthers } from '@/clear'
import { dropHidden } from '@/dropHidden'
import type { OnlinePlace } from '@/drivers/driver'
import { checkFiles } from '@/drivers/checkFiles'
import type { PublicFiles } from '@/drivers/files'
import { fileAt } from '@/drivers/local'
import { change, readEdition, readNow, withdraw } from '@/editions'
import { pageKey } from '@/pagesIn'
import { hasPublic } from '@/publicFiles'
import { putReview } from '@/put'
import type { Described } from '@/review'
import { clearEnded, clearFilms, clearShown } from '@/share'
import { KEYS, type ReviewStore } from '@/store'
import type { Review } from '@/view'
import { toSend } from '@/scraps'
import { sectionOf } from '@/section'
import { readSite, type Site } from '@/site'
import { addName, videosIn } from '@/videos'
import { belongTo, otherVideo } from '@/whose'
import { checkPlace } from '@/drivers/check'
import { strangersCannotOpen, type OtherVideo } from '@/drivers/checkOthers'
import { findingsOf } from '@/drivers/finding'
import { askAt } from '@/drivers/nothing'
import {
  closeIfFound,
  isReady,
  listed,
  mustChange,
  notReady,
  tryPlaceWithTrial,
} from '@/trial'

type Files = ReadonlyMap<string, string>
type Say = (text: string) => void

/** A video at a place online. */
export interface Connected {
  place: OnlinePlace
  name: string
  /** What the place keeps of it. */
  section: ReviewStore
  /** Where people open it, without a slash at the end. */
  address: string
  /** Where the key to the place is kept. */
  keyFile: string
  /** Where files go, if they do not go to the place itself. */
  files?: PublicFiles
}

export interface Publishing extends Omit<
  Connected,
  'name' | 'section' | 'address'
> {
  /** The files of the review's own pages, by their names. */
  pages: Files
  say: Say
}

/** Removes all editions and videos for friends that nobody can see any more. */
async function clearOld(
  section: ReviewStore,
  files?: PublicFiles
): Promise<void> {
  const now = await readNow(section)
  const kept = [now?.edition, now?.before].filter((one) => one != null)
  await clearOthers(section, KEYS.editions, kept)
  const editions = await Promise.all(
    kept.map((edition) => readEdition(section, edition))
  )
  const pieces = editions.flatMap((one) => Object.values(one?.pieces ?? {}))
  await clearOthers(section, KEYS.contents, [...new Set(pieces.flat())])
  await clearFilms(section)
  if (files) await clearShown(section, files)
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
async function shownAt(section: ReviewStore) {
  const edition = (await readNow(section))?.edition ?? null
  return edition === null
    ? undefined
    : (await readEdition(section, edition))?.review
}

const versionOf = ({ video }: Review): string =>
  video ? `version ${video.version}` : 'no video'

/** What people see at a place after something went wrong. */
async function seenAt({ store }: OnlinePlace, section?: ReviewStore) {
  try {
    const there = await store.gateThere()
    if (there === undefined) return 'Nothing was changed there'
    const site = await readSite(store)
    if (site?.gate !== there || !site.isOpen) {
      const videos = await videosIn(store)
      return `Nobody sees anything there now${videos.length === 0 ? '' : `. ${listed(videos)} can be seen again after a "publish" that finds nothing wrong`}`
    }
    const review = section && (await shownAt(section))
    return review
      ? `People see "${review.title}" there, with ${versionOf(review)}`
      : 'Nobody sees this video there now'
  } catch {
    return 'It is not known what people see there now. "withdraw" closes it'
  }
}

/** Adds what people see now to whatever goes wrong. */
async function tellingWhatIsSeen<Result>(
  { place, section }: Pick<Connected, 'place'> & { section?: ReviewStore },
  run: () => Promise<Result>
): Promise<Result> {
  try {
    return await run()
  } catch (error) {
    const problem = error instanceof Error ? error.message : String(error)
    const seen = await seenAt(place, section)
    throw new Error(`${problem}\n${seen}`, { cause: error })
  }
}

/** Without the key nobody can change or close a review from here. */
export const notOurs = ({ address }: OnlinePlace, keyFile: string): Error =>
  new Error(
    `What is at ${address} does not know the key in ${keyFile}. If you published from another computer, copy that file from there. If the key is lost, delete the site at Netlify to close the review. If it is something else, name another site`
  )

/** What holds at a place. Throws if it belongs to something else. */
async function siteAt({ place, keyFile }: Publishing) {
  const { store } = place
  if ((await store.gateThere()) !== undefined) return readSite(store)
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

/** Installs the gate of this program and opens the place once it has passed. */
async function installAndTry(
  publishing: Publishing,
  site: Site | undefined
): Promise<void> {
  const { place, say } = publishing
  const { store, gate } = place
  await installAt(publishing)
  say('Trying to get in without an invitation')
  await tryPlaceWithTrial(place, site)
  await clearOthers(store, KEYS.gates, [gate])
}

/** Tries a place that nobody uses, and leaves nothing there but the login. */
export const tryPlace = (publishing: Publishing): Promise<void> =>
  tellingWhatIsSeen(publishing, async () => {
    const { place } = publishing
    const site = await siteAt(publishing)
    const shown = await shownThere(place, site)
    if (shown.length > 0) {
      throw new Error(
        `${listed(shown)} can be seen at ${place.address}. Trying everything would interrupt that, so use a site that nobody needs`
      )
    }
    await installAndTry(publishing, site)
  })

type Whole = Publishing &
  Connected & { described: Pick<Described, 'review' | 'files'> }

/**
 * Shows a video instead of the version before, and returns what to say about it.
 * If it fails, the error says what people see.
 */
export const publish = (whole: Whole): Promise<string> =>
  tellingWhatIsSeen(whole, () => publishNow(whole))

/** The videos that are shown at a place. Without a gate it has no store yet. */
const shownThere = async ({ store }: OnlinePlace, site: Site | undefined) =>
  site ? videosIn(store) : []

/** The videos that are shown there, each with one of its files. */
async function targetsIn(store: ReviewStore): Promise<readonly OtherVideo[]> {
  return Promise.all(
    (await videosIn(store)).map(async (one) => {
      const found = await readEdition(sectionOf(store, one.name), one.edition)
      return { ...one, files: Object.keys(found?.files ?? {}).slice(0, 1) }
    })
  )
}

/** Sees to it that the gate of this program is there, was tried and is open. */
async function openPlace(publishing: Publishing): Promise<void> {
  const { place, say } = publishing
  const { store } = place
  const site = await siteAt(publishing)
  if (await isReady(place, site)) {
    const missing = await place.missingForLogin()
    if (missing.length > 0) throw notReady(missing)
    return
  }
  const shown = await shownThere(place, site)
  if (shown.length > 0)
    say(`Nobody can watch ${listed(shown)} until the new login was tried`)
  await installAndTry(publishing, site)
  const targets = await targetsIn(store)
  await closeIfFound(
    place,
    await findingsOf('A stranger gets nothing of the videos there', () =>
      strangersCannotOpen(askAt(place), targets)
    )
  )
}

async function publishNow({
  described,
  ...publishing
}: Whole): Promise<string> {
  const { files: at } = publishing
  // Without the key to it, or without an answer, nothing is changed anywhere
  await at?.list('try/')
  // Whatever it was given, nothing else goes any further
  const { review, files } = toSend(described)
  const hidden = [...described.files.keys()].filter((id) => !files.has(id))
  const { place, name, section, address, say } = publishing
  const { store, closed, ask } = place
  const isThere = (await siteAt(publishing)) !== undefined
  if (isThere && !at && (await hasPublic(section))) {
    throw new Error(
      `Files of this video are at a public place, and the description of ${place.address} does not name it any more. Put "files" back, or withdraw the video first`
    )
  }
  const there = isThere ? (await shownAt(section))?.title : undefined
  const other = otherVideo({ address }, there, review.title)
  if (other !== undefined) {
    throw new Error(
      `${other}. Choose another name for this one in review/review.json, or withdraw that one first`
    )
  }
  await openPlace(publishing)
  // A new version does not end what people are talking about
  const now = await readNow(section)
  const seen = now?.number ?? 0
  const before = now?.edition ?? null
  const takesComments = now?.takesComments ?? false

  const left = await belongTo(section, review.title)
  await addName(store, name)
  say('Uploading the review')
  // All that could go wrong comes before the review is shown
  const looked = {
    ...{ earlier: await place.earlier(), files: await someOf(files) },
    others: (await targetsIn(store)).filter((one) => one.name !== name),
  }
  const edition = await putReview(section, { review, files }, at)
  const addresses = (await readEdition(section, edition))?.review.addresses
  const elsewhere = at && addresses && { files: at, addresses }
  if (elsewhere) await checkFiles(at, addresses, looked.files)
  await mustChange(change(section, seen, { edition, before, takesComments }))
  say('Trying once more to get in without an invitation')
  const found = await checkPlace({
    ...{ address: place.address, store, closed, ask, name, isForTests: false },
    ...{ ...looked, elsewhere, hidden, edition, title: review.title },
  })
  await closeIfFound(place, found, section)
  if (before !== null) await dropHidden(section, before, review)
  await clearOld(section, at)
  const sizes: Record<string, number> =
    (await readEdition(section, edition))?.files ?? {}
  const size = Object.values(sizes).reduce((sum, one) => sum + one, 0)
  return `"${review.title}" is online, with ${versionOf(review)}, ${sizeOf(size)}: ${address}\nOnly those who are invited can see it${left === undefined ? '' : `. Whoever was invited to "${left}", which had this name before, is not invited to this one`}${takesComments ? '' : '\nNobody can write there. "allow-comments" changes that'}`
}

/** Closes a video first, and deletes it then. Those invited stay so. */
export async function takeAway(
  section: ReviewStore,
  files?: PublicFiles
): Promise<void> {
  await withdraw(section)
  await clearOld(section)
  await clearEnded(section, files, {
    done: 'The review is withdrawn',
    next: 'Run "withdraw" again',
  })
}
