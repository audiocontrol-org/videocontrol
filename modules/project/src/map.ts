/** The map of the work: what has to be made for a video, and what is settled. */
import type { NewEntry } from '@/entries'

/** The neighborhoods of the map, which are the phases of the work. */
export const AREAS = [
  'kickoff',
  'concept',
  'discovery',
  'directions',
  'story',
  'storyboard',
  'renders',
] as const
export type AreaId = (typeof AREAS)[number]

/** What the lock settles, together with everything in it. */
const LOCKED_AREAS: readonly AreaId[] = ['concept', 'discovery', 'directions']
/** Every beat of the story is made as a still and as a render as well. */
const areasWith = (area: AreaId): readonly AreaId[] =>
  area === 'story' ? ['story', 'storyboard', 'renders'] : [area]

export interface PlannedStop {
  area: AreaId
  name: string
  settled: boolean
  /** It came to a neighborhood where something was settled already. */
  added: boolean
}

type MapEntry = Extract<NewEntry, { type: 'map' }>
type Stops = readonly PlannedStop[]
type Added = NonNullable<MapEntry['adds']>[number]

/** How a stop is named, such as "renders/Chorus 1". */
export const stopId = ({
  area,
  name,
}: Pick<PlannedStop, 'area' | 'name'>): string => `${area}/${name}`

/** The names of all stops that an entry adds. */
export const stopsAddedBy = (entry: NewEntry): string[] =>
  entry.type === 'map'
    ? (entry.adds ?? []).flatMap(({ area, name }) =>
        areasWith(area).map((one) => stopId({ area: one, name }))
      )
    : []

/** Returns the stop with this name, or says which there are. */
export function findStop(stops: Stops, id: string): PlannedStop {
  const stop = stops.find((one) => stopId(one) === id)
  if (stop) return stop
  const area = id.split('/')[0]
  const near = stops.filter((one) => one.area === area).map(stopId)
  throw new Error(
    `There is no stop "${id}" on the map. ${
      near.length === 0
        ? `Its first part is one of ${AREAS.join(', ')}, and only what was added is there`
        : `There are ${near.map((one) => `"${one}"`).join(', ')}`
    }`
  )
}

function checkLocked(
  { settled, area, name }: PlannedStop,
  lockedSince: number | undefined
): void {
  if (lockedSince === undefined || !settled) return
  if (!LOCKED_AREAS.includes(area)) return
  throw new Error(
    `"${stopId({ area, name })}" is settled, and the direction is locked since entry ${lockedSince}. To change it, go back first`
  )
}

function dropAll(
  stops: Stops,
  ids: readonly string[],
  lockedSince: number | undefined
): Stops {
  const gone = new Set<string>()
  for (const id of ids) {
    const stop = findStop(stops, id)
    checkLocked(stop, lockedSince)
    for (const area of areasWith(stop.area)) {
      gone.add(stopId({ area, name: stop.name }))
    }
  }
  return stops.filter((stop) => !gone.has(stopId(stop)))
}

/** Puts a stop into its neighborhood, before another one or at the end. */
function put(stops: Stops, { area, name, before }: Added): Stops {
  const here = stops.filter((stop) => stop.area === area)
  const found = here.findIndex((stop) => stop.name === before)
  const at = found === -1 ? here.length : found
  const added = here.some(({ settled }) => settled)
  const now = [
    ...here.slice(0, at),
    { area, name, settled: false, added },
    ...here.slice(at),
  ]
  return AREAS.flatMap((one) =>
    one === area ? now : stops.filter((stop) => stop.area === one)
  )
}

function add(stops: Stops, stop: Added): Stops {
  const { area, name, before } = stop
  const has = (where: AreaId, what: string) =>
    stops.some((one) => one.area === where && one.name === what)
  if (name.includes('/')) {
    throw new Error(`The name "${name}" must not have a "/" in it`)
  }
  if (has(area, name)) {
    throw new Error(
      `"${name}" is in the ${area} already. If there are several, number them`
    )
  }
  if (before !== undefined && !has(area, before)) {
    throw new Error(`There is no "${before}" in the ${area} to come before`)
  }
  return areasWith(area)
    .filter((one) => !has(one, name))
    .reduce((all, one) => put(all, { ...stop, area: one }), stops)
}

function setSettled(stops: Stops, id: string, settled: boolean): Stops {
  const stop = findStop(stops, id)
  if (stop.settled === settled) {
    throw new Error(`"${id}" is ${settled ? 'settled already' : 'not settled'}`)
  }
  return stops.map((one) => (one === stop ? { ...one, settled } : one))
}

/**
 * Returns the stops after an entry. Throws if it is not possible.
 * `lockedSince` is the number of the entry that locked the direction.
 */
export function changeMap(
  before: Stops,
  { adds = [], drops = [], settles = [], reopens = [] }: MapEntry,
  lockedSince: number | undefined
): Stops {
  if ([adds, drops, settles, reopens].every(({ length }) => length === 0)) {
    throw new Error(
      'This changes nothing on the map. Give it "adds", "drops", "settles" or "reopens"'
    )
  }
  let stops = adds.reduce(add, dropAll(before, drops, lockedSince))
  for (const id of settles) stops = setSettled(stops, id, true)
  for (const id of reopens) {
    checkLocked(findStop(stops, id), lockedSince)
    stops = setSettled(stops, id, false)
  }
  return stops
}
