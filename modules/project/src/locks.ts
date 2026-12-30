/** Which deliverable builds on which, and what opens and locks with it. */
import type { NewEntry } from './entries'
import {
  changeMap,
  elementId,
  findStop,
  stopId,
  withElement,
  type AreaId,
  type PlannedStop,
  type Stops,
} from './map'

/** What stands directly below a stop. */
export function foundationsOf(stops: Stops, stop: PlannedStop): Stops {
  const { name, on } = stop
  const all = (area: AreaId) => stops.filter((one) => one.area === area)
  const same = (area: AreaId) => all(area).filter((one) => one.name === name)
  const first = (...choices: Stops[]) =>
    choices.find(({ length }) => length > 0) ?? []
  const brief = () => first(all('concept'), all('kickoff'))
  const forScene = () => [
    ...brief(),
    ...all('directions').filter(
      ({ scenes, element, terms }) =>
        // An element that is only proposed holds up nothing
        (!element || terms !== undefined) && (scenes?.includes(name) ?? true)
    ),
  ]
  switch (stop.area) {
    case 'kickoff':
      return []
    case 'concept':
      return all('kickoff')
    case 'discovery':
      return brief()
    case 'directions':
      return [
        ...brief(),
        ...all('directions').filter((one) => on.includes(stopId(one))),
      ]
    case 'story':
      return forScene()
    case 'storyboard':
      return first(same('story'), forScene())
    case 'renders':
      return first(same('storyboard'), same('story'), forScene())
  }
}

/** Everything that builds on these, directly or not, without them. */
export function buildingOn(stops: Stops, ids: readonly string[]): Stops {
  const reached = new Set(ids)
  const isReached = (stop: PlannedStop) => reached.has(stopId(stop))
  let before: number
  do {
    before = reached.size
    for (const stop of stops) {
      if (foundationsOf(stops, stop).some(isReached)) reached.add(stopId(stop))
    }
  } while (reached.size > before)
  return stops.filter((stop) => isReached(stop) && !ids.includes(stopId(stop)))
}

/** Opens all that build on something, because entry `cause` changed it. */
function openAbove(stops: Stops, id: string, cause: number): Stops {
  const above = new Set(buildingOn(stops, [id]))
  return stops.map((stop) =>
    above.has(stop) && !stop.causes.includes(cause)
      ? { ...stop, locked: false, causes: [...stop.causes, cause] }
      : stop
  )
}

const change = (stops: Stops, id: string, parts: Partial<PlannedStop>): Stops =>
  stops.map((stop) => (stopId(stop) === id ? { ...stop, ...parts } : stop))

const openBelow = (stops: Stops, id: string): PlannedStop | undefined =>
  foundationsOf(stops, findStop(stops, id)).find(({ locked }) => !locked)

function checkBelow(stops: Stops, id: string): void {
  const open = openBelow(stops, id)
  if (!open) return
  throw new Error(
    `"${id}" builds on "${stopId(open)}", which is not locked. Lock that first`
  )
}

/** Opens stops, and everything that builds on them. */
export function openStops(
  before: Stops,
  ids: readonly string[],
  entry: number
): Stops {
  for (const id of ids) {
    if (!findStop(before, id).locked) {
      throw new Error(`"${id}" is not locked, so there is nothing to open`)
    }
  }
  return ids.reduce(
    (stops, id) =>
      openAbove(
        change(stops, id, { locked: false, openedBy: entry }),
        id,
        entry
      ),
    before
  )
}

/** From the bottom up, so that a stop comes after what it builds on. */
function sorted(stops: Stops, ids: readonly string[]): string[] {
  const rest = new Set(ids)
  const inOrder: string[] = []
  while (rest.size > 0) {
    const next = [...rest].filter(
      (id) =>
        !foundationsOf(stops, findStop(stops, id)).some((below) =>
          rest.has(stopId(below))
        )
    )
    for (const id of next) rest.delete(id)
    inOrder.push(...next)
  }
  return inOrder
}

/** Locks stops. Those in `fits` stayed as they were, so nothing above them opens. */
export function lockStops(
  before: Stops,
  ids: readonly string[],
  fits: readonly string[],
  entry: number
): Stops {
  for (const id of ids) {
    if (findStop(before, id).locked)
      throw new Error(`"${id}" is locked already`)
  }
  return sorted(before, [...new Set(ids)]).reduce((stops, id) => {
    checkBelow(stops, id)
    const stays = fits.includes(id)
    const { terms = entry } = findStop(stops, id)
    const locked = change(stops, id, {
      ...{ locked: true, openedBy: undefined, causes: [] },
      terms: stays ? terms : entry,
    })
    return stays ? locked : openAbove(locked, id, entry)
  }, before)
}

/** Locks again all that was locked before and that nothing holds open any more. */
const lockFree = (stops: Stops): Stops =>
  stops.map((stop) =>
    stop.terms !== undefined &&
    stop.openedBy === undefined &&
    stop.causes.length === 0
      ? { ...stop, locked: true }
      : stop
  )

/** Takes an opening back, before anything was changed. */
export function lockUnchanged(before: Stops, ids: readonly string[]): Stops {
  const taken = new Set<number>()
  let stops = before
  for (const id of ids) {
    const { openedBy } = findStop(stops, id)
    if (openedBy === undefined) {
      throw new Error(
        `"${id}" was not opened itself, but with something below it. Examine it, and lock it with a "lock" if it still fits`
      )
    }
    taken.add(openedBy)
    stops = change(stops, id, { openedBy: undefined })
  }
  for (const entry of taken) {
    // What the same entry still holds open keeps what is above it open
    const held = new Set(
      stops
        .filter(({ openedBy }) => openedBy === entry)
        .flatMap((stop) => buildingOn(stops, [stopId(stop)]).map(stopId))
    )
    stops = stops.map((stop) =>
      held.has(stopId(stop))
        ? stop
        : { ...stop, causes: stop.causes.filter((cause) => cause !== entry) }
    )
  }
  const after = lockFree(stops)
  const left = ids.find((id) => !findStop(after, id).locked)
  if (left === undefined) return after
  throw new Error(
    `"${left}" cannot be as it was: something that it builds on is open or has changed since. Examine it, and lock it without "unchanged" if it still fits`
  )
}

/** Returns the stops after an entry with the number `id`. Throws if it is not possible. */
export function stopsAfter(stops: Stops, entry: NewEntry, id: number): Stops {
  switch (entry.type) {
    case 'map':
      return changeMap(stops, entry)
    case 'proposal':
      return withElement(stops, entry)
    case 'open':
      return openStops(stops, entry.opens, id)
    case 'lock':
      return entry.unchanged
        ? lockUnchanged(stops, entry.locks)
        : lockStops(stops, entry.locks, Object.keys(entry.fits ?? {}), id)
    case 'decision': {
      const all = withElement(stops, { element: entry.element })
      const name = elementId(entry.element)
      const { locked } = findStop(all, name)
      if (entry.unchanged) return locked ? all : lockUnchanged(all, [name])
      return lockStops(
        locked ? openStops(all, [name], id) : all,
        [name],
        [],
        id
      )
    }
    default:
      return stops
  }
}

/** The entries whose words hold for these stops, or held until they were opened. */
export const termsOf = (stops: Stops): ReadonlySet<number> =>
  new Set(stops.flatMap(({ terms }) => terms ?? []))
