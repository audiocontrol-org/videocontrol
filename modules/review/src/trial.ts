/** Tries to get into a place, with something made up instead of the review. */
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileFrom } from '@/answers'
import { checkPlace, type CheckedPlace } from '@/drivers/check'
import { checkStore } from '@/drivers/checkStore'
import type { OnlinePlace } from '@/drivers/driver'
import type { Finding } from '@/drivers/finding'
import { change, PIECE, withdraw, type Now } from '@/editions'
import { inNewFolder } from '@/inNewFolder'
import { putReview } from '@/put'
import { encode, KEYS, type ReviewStore } from '@/store'
import type { Review } from '@/view'

export const TRIAL: Review = {
  ...{ title: 'A trial of this place', stage: 'Trial', length: 1 },
  ...{ video: undefined, acts: [], map: [], openings: [], agreed: [] },
  ...{ documents: [], assets: [], questions: [], rounds: [], lockable: [] },
  ...{ entry: 0, edition: null },
}

/** Is there if nobody could get in through this gate. */
const triedKey = (gate: string): string => `${KEYS.gates}${gate}/tried`

export const wasTried = async ({ store, gate }: OnlinePlace) =>
  (await store.get(triedKey(gate))) !== undefined

type Looked = Pick<CheckedPlace, 'earlier' | 'edition' | 'title' | 'files'>

/** Closes the place if a stranger gets anything, whoever has changed it last. */
export async function closeIfOpen(
  { address, store, closed, ask, gate }: OnlinePlace,
  looked: Looked,
  isForTests = false,
  others: readonly Finding[] = []
): Promise<void> {
  const place = { address, store, closed, ask, isForTests, ...looked }
  const found = [...others, ...(await checkPlace(place))]
  if (found.length === 0) return
  await withdraw(store)
  await store.delete(triedKey(gate))
  const list = found.map(({ check, problem }) => `- ${check}: ${problem}`)
  throw new Error(
    `This place is not safe, so it was closed\n${list.join('\n')}`
  )
}

export const notReady = (missing: readonly string[]): Error =>
  new Error(
    `Nobody could log in yet:\n${missing.map((one) => `- ${one}`).join('\n')}`
  )

export async function mustChange(
  store: ReviewStore,
  seen: number,
  to: Omit<Now, 'number'>
): Promise<number> {
  if (await change(store, seen, to)) return seen + 1
  throw new Error(
    'It was withdrawn or published from elsewhere meanwhile, so nothing of this was shown'
  )
}

/** Uploads something made up. It is no video, but nobody plays it. */
const putTrial = (store: ReviewStore, bytes: Uint8Array): Promise<string> =>
  inNewFolder(async (folder) => {
    const film = join(folder, 'video.mp4')
    await writeFile(film, bytes)
    const files = new Map([['video.mp4', film]])
    return putReview(store, { review: TRIAL, files })
  })

/**
 * Tries a gate that was just installed. What was shown before is shown again
 * only if nobody could get in: until then nothing real may stand behind it.
 */
export async function tryPlaceWithTrial(
  place: OnlinePlace,
  before: Now | undefined
): Promise<void> {
  const { store, gate } = place
  const shown = before?.edition ?? null
  const bytes = Uint8Array.from({ length: PIECE + 9 }, (_, at) => at % 251)
  const edition = await putTrial(store, bytes)
  const now = { gate, takesComments: false }
  const number = await mustChange(store, before?.number ?? 0, {
    ...{ ...now, edition, before: shown },
  })
  try {
    const missing = await place.missingForLogin()
    if (missing.length > 0) throw notReady(missing)
    const earlier = await place.earlier()
    await closeIfOpen(
      place,
      {
        ...{ earlier, edition, title: TRIAL.title },
        files: new Map([['video.mp4', fileFrom(bytes)]]),
      },
      // This also withdraws, which would log people out
      shown === null,
      await checkStore(store)
    )
    await store.set(triedKey(gate), encode(true), null)
    if (before && shown !== null) {
      const { before: last } = before
      await mustChange(store, number, {
        ...{ ...before, edition: shown, before: last, gate },
      })
    } else {
      await withdraw(store)
    }
  } catch (error) {
    // The first problem is the one to tell
    await withdraw(store).catch(() => undefined)
    throw error
  }
}
