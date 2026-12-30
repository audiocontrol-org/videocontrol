/** The map of the work: what has to be made for a video. */
import type { NewEntry } from './entries'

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

/** Every scene has a stop of its own in each of these. */
export const SCENE_AREAS: readonly AreaId[] = [
  ...(['story', 'storyboard', 'renders'] as const),
]

/** Every beat of the story is made as a still and as a render as well. */
const areasWith = (area: AreaId): readonly AreaId[] =>
  area === 'story' ? SCENE_AREAS : [area]

/** Something that has to be made, a deliverable, with its lock. */
export interface PlannedStop {
  area: AreaId
  name: string
  /** It came to a neighborhood where something was locked already. */
  added: boolean
  /** It came with a proposal, and is locked by a decision. */
  element: boolean
  /** The scenes that a design is for. Undefined for all of them. */
  scenes: readonly string[] | undefined
  /** The designs that a later design builds on. */
  on: readonly string[]
  locked: boolean
  /** The entry whose words hold. Undefined if it was never locked. */
  terms: number | undefined
  /** The entry that opened this one itself. */
  openedBy: number | undefined
  /** The entries that changed something below it since it was locked. */
  causes: readonly number[]
}

type MapEntry = Extract<NewEntry, { type: 'map' }>
export type Stops = readonly PlannedStop[]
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
    : entry.type === 'proposal' || entry.type === 'decision'
      ? [elementId(entry.element)]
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

function dropAll(stops: Stops, ids: readonly string[]): Stops {
  const gone = new Set<string>()
  for (const id of ids) {
    const stop = findStop(stops, id)
    for (const area of areasWith(stop.area)) {
      gone.add(stopId({ area, name: stop.name }))
    }
  }
  const locked = stops.find((stop) => stop.locked && gone.has(stopId(stop)))
  if (locked) {
    throw new Error(
      `"${stopId(locked)}" is locked. To drop it, open it first, if the director wants to`
    )
  }
  return stops
    .filter((stop) => !gone.has(stopId(stop)))
    .map((stop) => ({ ...stop, on: stop.on.filter((id) => !gone.has(id)) }))
}

/** The designs that hold by now for the scenes of a new one. Elements carry no other design. */
const designsBelow = (stops: Stops, scenes: Added['scenes']): string[] =>
  stops
    .filter(
      (stop) =>
        stop.area === 'directions' &&
        stop.locked &&
        !stop.element &&
        (stop.scenes?.some((name) => scenes?.includes(name)) ?? true)
    )
    .map(stopId)

/** Puts a stop into its neighborhood, before another one or at the end. */
function put(
  stops: Stops,
  { area, name, before, scenes }: Added,
  element: boolean
): Stops {
  const here = stops.filter((stop) => stop.area === area)
  const found = here.findIndex((stop) => stop.name === before)
  const at = found === -1 ? here.length : found
  const stop: PlannedStop = {
    ...{ area, name, element, scenes, locked: false, causes: [] },
    ...{ terms: undefined, openedBy: undefined },
    added: here.some(({ terms }) => terms !== undefined),
    on: area === 'directions' ? designsBelow(stops, scenes) : [],
  }
  const now = [...here.slice(0, at), stop, ...here.slice(at)]
  return AREAS.flatMap((one) =>
    one === area ? now : stops.filter((stop) => stop.area === one)
  )
}

function add(stops: Stops, stop: Added, element = false): Stops {
  const { area, name, before, scenes = [] } = stop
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
  if (scenes.length > 0 && area !== 'directions') {
    throw new Error(
      'Only a design in the "directions" says for which "scenes" it is'
    )
  }
  const unknown = scenes.find((scene) => !has('story', scene))
  if (unknown !== undefined) {
    throw new Error(
      `There is no scene "${unknown}" in the story that "${name}" could be for`
    )
  }
  return areasWith(area)
    .filter((one) => !has(one, name))
    .reduce((all, one) => put(all, { ...stop, area: one }, element), stops)
}

/** Returns the stops after an entry. Throws if it is not possible. */
export function changeMap(
  before: Stops,
  { adds = [], drops = [] }: MapEntry
): Stops {
  if (adds.length + drops.length === 0) {
    throw new Error(
      'This changes nothing on the map. Give it "adds" or "drops"'
    )
  }
  return adds.reduce((stops, stop) => add(stops, stop), dropAll(before, drops))
}

export const elementId = (name: string): string =>
  stopId({ area: 'directions', name })

/** An element is a deliverable from its first proposal on. */
export function withElement(
  stops: Stops,
  { element: name, scenes }: { element: string; scenes?: string[] }
): Stops {
  const there = stops.find((stop) => stopId(stop) === elementId(name))
  if (!there) return add(stops, { area: 'directions', name, scenes }, true)
  if (!there.element) {
    throw new Error(
      `"${name}" is a design of its own and no element. Open it to change it`
    )
  }
  if (scenes) {
    throw new Error(
      `"${name}" is on the map already, and for which scenes it is was said then`
    )
  }
  return stops
}
