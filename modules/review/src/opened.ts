/** What is open again, why, and what was found on examining it. */
import type { Entry, ProjectView, Stop } from '@videocontrol/project'
import { foundFor, isOpenAgain, WORDS } from '@/states'
import type { Found, Opening, SceneState, Thing } from '@/view'

type Stops = ProjectView['state']['stops']

/** In the order in which people want to know it. */
const ORDER: readonly Found[] = [
  ...(['change', 'here', 'opened', 'made', 'fits', 'examine'] as const),
]
const PARTS: Record<string, string> = {
  story: 'story',
  storyboard: 'still',
  renders: 'video',
}

/** The states of what was looked at since. */
const DONE: readonly Stop['state'][] = ['change', 'made', 'fits']

export const areaOf = (id: string): string => id.slice(0, id.indexOf('/'))
export const nameOf = (id: string): string => id.slice(id.indexOf('/') + 1)

/** Such as "Intro, verse 1 and chorus 1". */
export function listed(names: readonly string[]): string {
  const [first = '', ...rest] = names.map((name, index) =>
    index === 0 ? name : name.charAt(0).toLowerCase() + name.slice(1)
  )
  const last = rest.pop()
  return last === undefined
    ? first
    : `${[first, ...rest].join(', ')} and ${last}`
}

/** With small letters, as for the parts of a scene in a sentence. */
const partOf = (id: string): string | undefined => PARTS[areaOf(id)]

/** Names each scene once, with its parts, such as "Intro, story and still". */
export function titleOf(ids: readonly string[]): string {
  const parts = new Map<string, string[]>()
  for (const id of ids) {
    const part = partOf(id)
    const known = parts.get(nameOf(id)) ?? []
    parts.set(nameOf(id), part === undefined ? known : [...known, part])
  }
  const names = new Map<string, string[]>()
  for (const [name, own] of parts) {
    const text = listed(own)
    names.set(text, [...(names.get(text) ?? []), name])
  }
  return [...names]
    .map(([text, own]) =>
      text === '' ? listed(own) : `${listed(own)}, ${text}`
    )
    .join('; ')
}

/** Those that have the same reason are named together. */
function thingsOf(
  stops: readonly Stop[],
  sceneCount: number,
  pictureOf: (scene: string) => string | undefined
): Thing[] {
  const groups = new Map<string, Stop[]>()
  for (const stop of stops) {
    const key = JSON.stringify([areaOf(stop.id), stop.why])
    groups.set(key, [...(groups.get(key) ?? []), stop])
  }
  return [...groups.values()].map((group) => {
    const [first] = group
    const isAll =
      partOf(first.id) !== undefined &&
      group.length === sceneCount &&
      group.length > 1
    return {
      name: isAll
        ? `All ${sceneCount} scenes, ${partOf(first.id)}`
        : titleOf(group.map(({ id }) => id)),
      why: first.why,
      picture:
        group.length === 1 && areaOf(first.id) === 'storyboard'
          ? pictureOf(first.name)
          : undefined,
    }
  })
}

/** The words that were agreed with an entry. */
export const heldBy = (entry: Entry): readonly string[] =>
  entry.type === 'lock'
    ? entry.holds
    : entry.type === 'decision'
      ? [`${entry.element}: ${entry.decided}`]
      : []

/** The stops that an entry gave new words, and not those that only still fit. */
function changedBy(entry: Entry): readonly string[] {
  switch (entry.type) {
    case 'open':
      return entry.opens
    case 'lock':
      return entry.locks.filter((id) => !(id in (entry.fits ?? {})))
    case 'decision':
      return [`directions/${entry.element}`]
    default:
      return []
  }
}

const last = <Item>(
  items: readonly Item[],
  isIt: (item: Item) => boolean
): Item | undefined => items.filter(isIt).at(-1)

const concerns = (entry: Entry, ids: readonly string[]): boolean =>
  changedBy(entry).some((id) => ids.includes(id))

/** Whether an entry locks something. */
const settles = ({ type }: Entry): boolean =>
  type === 'lock' || type === 'decision'

/** Because of which entry a stop is open. Undefined if it is not open again. */
function causeOf(stop: Stops[number] | undefined): number | undefined {
  return stop?.locked === false
    ? (stop.openedBy ?? stop.causes.at(-1))
    : undefined
}

/** All changes that something still has to be examined for, the oldest first. */
export function openingsOf(
  { state, entries, map }: ProjectView,
  pictureOf: (scene: string) => string | undefined
): Opening[] {
  const shown = map.flatMap(({ stops }) => stops)
  const sceneCount = state.stops.filter(({ area }) => area === 'story').length
  const causes = new Map<number, Stop[]>()
  const wasLocked = ({ id }: Stop): boolean =>
    entries.some((entry) => entry.type === 'lock' && entry.locks.includes(id))
  for (const stop of shown) {
    const planned = state.stops.find(
      ({ area, name }) => `${area}/${name}` === stop.id
    )
    const cause = causeOf(planned)
    if (cause === undefined || foundFor(stop) === undefined) continue
    // Made for the first time, and not anew
    if (stop.state === 'made' && !wasLocked(stop)) continue
    causes.set(cause, [...(causes.get(cause) ?? []), stop])
  }
  return [...causes]
    .sort(([one], [other]) => one - other)
    .flatMap(([id, stops]) => {
      const entry = entries.find((one) => one.id === id)
      if (!entry) return []
      const foundations = new Set(
        state.stops.flatMap(({ area, name, causes: all }) =>
          all.includes(id) ? [] : `${area}/${name}`
        )
      )
      const changed = changedBy(entry).filter((one) => foundations.has(one))
      const earlier = entries.filter((one) => one.id < id)
      const before = last(
        earlier,
        (one) => heldBy(one).length > 0 && concerns(one, changed)
      )
      // Who opened it said why. The lock that followed only says what holds now
      const said =
        entry.type === 'lock'
          ? (last(
              earlier,
              (one) =>
                one.type === 'open' &&
                one.id > (before?.id ?? 0) &&
                concerns(one, changed)
            ) ?? entry)
          : entry
      return {
        entry: id,
        what: titleOf(changed),
        isNew: !earlier.some((one) => settles(one) && concerns(one, changed)),
        ...{ words: said.words, at: said.at },
        ...{ before: before ? heldBy(before) : [], now: heldBy(entry) },
        done: stops.filter((stop) => DONE.includes(stop.state)).length,
        all: stops.length,
        findings: ORDER.map((found) => ({
          found,
          things: thingsOf(
            stops.filter((stop) => foundFor(stop) === found),
            sceneCount,
            pictureOf
          ),
        })).filter(({ things }) => things.length > 0),
      }
    })
}

/** The state of a scene, by its stops in the story, storyboard and renders. */
export function sceneStateOf(stops: readonly Stop[]): SceneState {
  const at = (area: string) => stops.find(({ id }) => areaOf(id) === area)
  const isMade = (stop: Stop | undefined) =>
    stop !== undefined && stop.state !== 'open'
  const [still, video] = [at('storyboard'), at('renders')]
  if (!isMade(still) && !isMade(video)) return 'planned'
  if (stops.some(isOpenAgain)) return 'opened'
  if (video?.state === 'locked') return 'locked'
  return isMade(video) ? 'review' : 'sketched'
}

/** What to say about a scene that is open again: the first thing to be done. */
export function findingOf(stops: readonly Stop[]): string | undefined {
  for (const state of ['opened', 'change', 'examine', 'fits'] as const) {
    const stop = stops.find((one) => one.state === state)
    if (!stop) continue
    // Not "Still, has to change", which can be read in two ways
    return `The ${PARTS[areaOf(stop.id)]}: ${WORDS[stop.here ? 'here' : state]}`
  }
  return undefined
}
