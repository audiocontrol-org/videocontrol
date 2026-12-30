/** What the director can lock or decide right now, and what that would open. */
import type { Opened } from './disk'
import type { NewEntry, WrittenEntry } from './entries'
import { stopsAfter } from './locks'
import { stopId, type PlannedStop } from './map'
import { elementOf } from './order'
import { accepted } from './record'
import { mapOf, readWork, type Work } from './work'

/** Stops that can be locked together. */
export interface Offer {
  locks: readonly string[]
  /** What has to be examined because of it. */
  opens: readonly string[]
  /** Nothing about them has changed, so nothing opens. */
  isAgain: boolean
}

/** What is said is filled in once somebody has said it. */
const SAID = { heard: 'review', words: '-', why: null } as const

/** What an entry would open. Undefined if it would be refused. */
async function reachOfEntry(
  opened: Opened,
  work: Work,
  entry: WrittenEntry
): Promise<readonly string[] | undefined> {
  const { stops } = opened.own.state
  const id = opened.own.record.entries.length + 1
  let filled: NewEntry
  try {
    filled = (await accepted(opened, entry)).filled
  } catch {
    return undefined
  }
  const wasThere = new Set(
    stops
      .filter((stop) => stop.locked || work.made[stopId(stop)] !== undefined)
      .map(stopId)
  )
  return stopsAfter(stops, filled, id)
    .filter((stop) => !stop.locked && stop.causes.includes(id))
    .map(stopId)
    .filter((one) => wasThere.has(one))
}

const lockOf = (locks: string[]): WrittenEntry => ({
  ...{ ...SAID, type: 'lock', locks },
  ...{ holds: [], version: null },
})

/** As many of these as can be locked together, from the bottom up. */
async function offerOf(
  opened: Opened,
  work: Work,
  ids: readonly string[],
  isAgain: boolean
): Promise<Offer[]> {
  let locks: string[] = []
  let opens: readonly string[] = []
  for (const id of ids) {
    const reach = await reachOfEntry(opened, work, lockOf([...locks, id]))
    if (reach === undefined) continue
    locks = [...locks, id]
    opens = reach
  }
  return locks.length === 0 ? [] : [{ locks, opens, isAgain }]
}

const SCENES: readonly string[] = ['story', 'storyboard', 'renders']

/** Whether there is something to look at that is newer than its opening. */
function isMade(stop: PlannedStop, state: string, work: Work): boolean {
  if (state === 'made') return true
  const { [stopId(stop)]: made } = work.made
  return (
    state === 'opened' &&
    made !== undefined &&
    stop.openedBy !== undefined &&
    made.after >= stop.openedBy
  )
}

/** First all that still fits, then what was made, each scene by itself. */
export async function offersIn(opened: Opened): Promise<readonly Offer[]> {
  const { stops } = opened.own.state
  const work = await readWork(opened.own.folder)
  const states = new Map(
    mapOf(stops, work).flatMap((area) =>
      area.stops.map(({ id, state }) => [id, state] as const)
    )
  )
  const fits: string[] = []
  const made = new Map<string, string[]>()
  for (const stop of stops) {
    const id = stopId(stop)
    const state = states.get(id) ?? 'open'
    if (state === 'fits') fits.push(id)
    if (!isMade(stop, state, work)) continue
    const key = SCENES.includes(stop.area) ? stop.name : id
    made.set(key, [...(made.get(key) ?? []), id])
  }
  const offers = [await offerOf(opened, work, fits, true)]
  for (const ids of made.values()) {
    offers.push(await offerOf(opened, work, ids, false))
  }
  return offers.flat()
}

/** The proposals that can be decided now, by number, and what that would open. */
export async function decidableIn(
  opened: Opened
): Promise<ReadonlyMap<number, readonly string[]>> {
  const { state, folder } = opened.own
  const work = await readWork(folder)
  const decidable = new Map<number, readonly string[]>()
  for (const [id, { entry }] of state.proposals) {
    const { element } = entry
    if (elementOf(state, element).answered === id) continue
    const reach = await reachOfEntry(opened, work, {
      ...{ ...SAID, type: 'decision', element, proposal: id },
      ...{ decided: '-', turnedDown: [] },
    })
    if (reach) decidable.set(id, reach)
  }
  return decidable
}
