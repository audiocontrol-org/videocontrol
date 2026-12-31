/** Tries to get into a place, with something made up instead of the videos. */
import { errorMessage } from '@videocontrol/video-core'
import { fileFrom } from '@/answers'
import { clearAll } from '@/clear'
import { checkPlace, FROM_INSIDE, type CheckedPlace } from '@/drivers/check'
import { checkStore } from '@/drivers/checkStore'
import type { OnlinePlace } from '@/drivers/driver'
import type { Finding } from '@/drivers/finding'
import { change, PIECE, withdraw } from '@/editions'
import { withFile } from '@/inNewFolder'
import { putReview } from '@/put'
import { sectionOf } from '@/section'
import { changeSite, closeSite, type Site } from '@/site'
import { encode, KEYS, type ReviewStore } from '@/store'
import { videosIn } from '@/videos'
import type { Review } from '@/view'

const TRIAL: Omit<Review, 'title'> = {
  ...{ stage: 'Trial', length: 1 },
  ...{ video: undefined, acts: [], map: [], openings: [], agreed: [] },
  ...{ documents: [], assets: [], questions: [], rounds: [], lockable: [] },
  scrapbook: [],
  keptBack: 0,
  ...{ entry: 0, edition: null },
}

/** Two, so that it can be tried to get from one into the other. */
const TRIALS = [
  { name: '_trial-a', title: 'A trial of this place', takesComments: false },
  { name: '_trial-b', title: 'Another trial', takesComments: true },
]

/** Is there if nobody could get in through this gate. */
const triedKey = (gate: string): string => `${KEYS.gates}${gate}/tried`

/** Whether the gate of this program holds there, passed, and is open. */
export const isReady = async (
  { store, gate }: OnlinePlace,
  site: Site | undefined
): Promise<boolean> =>
  site?.gate === gate &&
  site.isOpen &&
  // An update from elsewhere may have broken off
  (await store.gateThere()) === gate &&
  (await store.get(triedKey(gate))) !== undefined

/** The titles of videos, for a sentence. */
export const listed = (videos: readonly { title: string }[]): string =>
  videos.map(({ title }) => `"${title}"`).join(', ')

/**
 * Closes what a check has found something about, and tells it. That is the place
 * with all of its videos. Only the video of `section` is closed if nothing was
 * found open, and something could not be tried. It stays away in any case.
 */
export async function closeIfFound(
  { store, gate }: OnlinePlace,
  found: readonly Finding[],
  section?: ReviewStore
): Promise<void> {
  if (found.length === 0) return
  const isUnsure = found.every((one) => one.isUnsure)
  const staysOpen = isUnsure && section !== undefined
  // Each is done even if another one fails
  const done = await Promise.allSettled([
    ...(section ? [withdraw(section)] : []),
    ...(staysOpen ? [] : [closeSite(store), store.delete(triedKey(gate))]),
  ])
  const failed = done.find((one) => one.status === 'rejected')
  const what = isUnsure
    ? 'It could not be tried to the end'
    : 'This place is not safe'
  let then = 'so this video was taken offline again'
  if (failed)
    then = `and closing it did not work: ${errorMessage(failed.reason)}. People may still get in. Run "videocontrol-review withdraw --everything" until that works`
  else if (!staysOpen) {
    // What was found matters more than the titles
    const videos = await videosIn(store).catch(() => [])
    then = `so it was closed${videos.length === 0 ? '' : `, with ${listed(videos)}`}`
  }
  const list = found.map(({ check, problem }) => `- ${check}: ${problem}`)
  throw new Error(`${what}, ${then}\n${list.join('\n')}`)
}

export const notReady = (missing: readonly string[]): Error =>
  new Error(
    `Nobody could log in yet:\n${missing.map((one) => `- ${one}`).join('\n')}`
  )

export async function mustChange(isDone: Promise<boolean>): Promise<void> {
  if (await isDone) return
  throw new Error(
    'It was withdrawn or published from elsewhere meanwhile, so nothing of this was shown'
  )
}

const clearTrials = async (store: ReviewStore): Promise<void> => {
  for (const { name } of TRIALS) await clearAll(sectionOf(store, name), '')
}

/** Shows something made up. It is no video, but nobody plays it. */
async function showTrial(
  store: ReviewStore,
  { name, title, takesComments }: (typeof TRIALS)[number],
  bytes: Uint8Array
) {
  const section = sectionOf(store, name)
  const edition = await withFile(bytes, (film) =>
    putReview(section, {
      ...{ review: { ...TRIAL, title }, files: new Map([['video.mp4', film]]) },
    })
  )
  const now = { edition, before: null, takesComments }
  await mustChange(change(section, 0, now))
  return { name, title, edition, files: ['video.mp4'] }
}

/**
 * Tries a gate that was just installed. Until nobody could get in, it knows
 * only what is made up here, and none of the videos.
 */
export async function tryPlaceWithTrial(
  place: OnlinePlace,
  before: Site | undefined
): Promise<void> {
  const { store, gate, address, closed, ask } = place
  const seen = before?.number ?? 0
  await mustChange(changeSite(store, seen, { gate, isOpen: false }))
  // Left there by a trial that broke off
  await clearTrials(store)
  try {
    const bytes = Uint8Array.from({ length: PIECE + 9 }, (_, at) => at % 251)
    const [one, other] = await Promise.all(
      TRIALS.map((trial) => showTrial(store, trial, bytes))
    )
    const missing = await place.missingForLogin()
    if (missing.length > 0) throw notReady(missing)
    const common = {
      ...{ address, store, closed, ask, isForTests: true, hidden: [] },
      earlier: await place.earlier(),
      files: new Map([['video.mp4', fileFrom(bytes)]]),
    }
    const checkedAs = (own: typeof one, from: typeof one): CheckedPlace => ({
      ...{ ...own, ...common },
      others: [from],
    })
    await closeIfFound(place, [
      ...(await checkStore(store)),
      ...(await checkPlace(checkedAs(other, one), [FROM_INSIDE])),
      // This withdraws it in the end, so it comes last
      ...(await checkPlace(checkedAs(one, other))),
    ])
    await store.set(triedKey(gate), encode(true), null)
  } finally {
    // What went wrong before is the one to tell
    await clearTrials(store).catch(() => undefined)
  }
  await mustChange(changeSite(store, seen + 1, { gate, isOpen: true }))
}
