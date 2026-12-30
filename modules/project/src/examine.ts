/** What has to be looked at again, because something below it has changed. */
import { buildingOn, foundationsOf } from './locks'
import { findStop, stopId, type PlannedStop, type Stops } from './map'
import type { Work } from './work'

/** Not examined yet, found to fit as it is, or found that it has to change. */
export type Look = 'examine' | 'fits' | 'change'

/** What is due for a stop after a change below it. Undefined if nothing is. */
export function lookAt(stop: PlannedStop, work: Work): Look | undefined {
  const cause = stop.causes.at(-1)
  if (cause === undefined) return undefined
  const id = stopId(stop)
  const made = work.made[id]
  if (made ? made.after >= cause : stop.terms === undefined) return undefined
  const finding = work.findings[id]
  if (finding?.about !== cause) return 'examine'
  return finding.fits ? 'fits' : 'change'
}

/** Whether there is something that a change below it can touch. */
export const isThere = (stop: PlannedStop, work: Work): boolean =>
  stop.locked || work.made[stopId(stop)] !== undefined

/** Whether something was made for a stop after an entry. */
export const isMadeSince = (id: string, entry: number, work: Work): boolean => {
  const { [id]: made } = work.made
  return made !== undefined && made.after >= entry
}

/** What an opening reaches: all that is locked, and what was made for the rest. */
export function reachOf(stops: Stops, id: string, work: Work): Stops {
  // As if it had been locked: an element that is only proposed holds up nothing
  const asLocked = stops.map((stop) =>
    stopId(stop) === id ? { ...stop, terms: stop.terms ?? 0 } : stop
  )
  return buildingOn(asLocked, [id]).filter((stop) => isThere(stop, work))
}

/** The number of the change that a finding is about. Throws if there is nothing to examine yet. */
export function causeToExamine(stops: Stops, id: string, work: Work): number {
  const stop = findStop(stops, id)
  const cause = stop.causes.at(-1)
  if (cause === undefined || !lookAt(stop, work)) {
    throw new Error(
      `Nothing that "${id}" builds on has changed since it was made, so there is nothing to examine`
    )
  }
  const below = foundationsOf(stops, stop).find(
    (one) => !one.locked && lookAt(one, work) !== 'fits'
  )
  if (!below) return cause
  throw new Error(
    `"${id}" builds on "${stopId(below)}", which is open. Finish that first, or it is examined twice`
  )
}

/** Whether a stop is locked again as it was, because it was found to fit. */
const staysAsItWas = (stop: PlannedStop, work: Work): boolean =>
  // Who opens something itself wants it different, so it counts as changed
  stop.openedBy === undefined && lookAt(stop, work) === 'fits'

/** Why each stop that is to be locked still fits. Throws if one cannot be locked yet. */
export function fitsOf(
  stops: Stops,
  ids: readonly string[],
  work: Work
): Record<string, string> {
  const fits: Record<string, string> = {}
  for (const id of ids) {
    const stop = findStop(stops, id)
    const look = lookAt(stop, work)
    if (look === 'examine') {
      throw new Error(
        `Something that "${id}" builds on has changed. Examine it before the lock: videocontrol-project examine "${id}"`
      )
    }
    if (look === 'change') {
      throw new Error(
        `"${id}" was found to need a change${
          stop.element
            ? '. Make a new "proposal" for it, and record the "decision", which locks it'
            : ', and was not made anew since. Do that first, and say so with "work" and --made'
        }`
      )
    }
    if (!staysAsItWas(stop, work)) continue
    const changed = foundationsOf(stops, stop).find(
      (one) => !one.locked && !staysAsItWas(one, work)
    )
    if (changed) {
      throw new Error(
        `"${id}" was examined before "${stopId(changed)}" was changed. Lock that first, and examine "${id}" again`
      )
    }
    fits[id] = work.findings[id].why
  }
  return fits
}

/** Throws if something was made anew since these were opened. */
export function checkUntouched(
  stops: Stops,
  ids: readonly string[],
  work: Work
): void {
  for (const id of ids) {
    const { openedBy } = findStop(stops, id)
    if (openedBy === undefined) continue
    const touched = [id, ...buildingOn(stops, [id]).map(stopId)].find((one) =>
      isMadeSince(one, openedBy, work)
    )
    if (touched === undefined) continue
    throw new Error(
      `"${touched}" was made anew since then, so this cannot be taken back as if nothing had changed. Lock it without "unchanged"`
    )
  }
}
