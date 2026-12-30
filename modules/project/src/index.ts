import { addTo } from './adding'
import { open } from './disk'
import type { Entry, Without, WrittenEntry } from './entries'
import type { State } from './order'
import { decidableIn, offersIn, type Offer } from './offers'
import type { Policy } from './policy'
import { mapIn, type Area } from './work'

/** What the review website needs to know of a video. */
export interface ProjectView {
  state: State
  policies: readonly Policy[]
  entries: readonly Entry[]
  /** The seven neighborhoods of the work with their stops. */
  map: readonly Area[]
  /** What the director can lock right now. */
  offers: readonly Offer[]
  /** The proposals that can be decided right now, and what that would open. */
  decidable: ReadonlyMap<number, readonly string[]>
}

export async function openProject(folder: string): Promise<ProjectView> {
  const opened = await open(folder)
  const { own, policies } = opened
  return {
    state: own.state,
    policies,
    entries: own.record.entries,
    map: await mapIn(own),
    offers: await offersIn(opened),
    decidable: await decidableIn(opened),
  }
}

/** What the director can do by pressing a button on the page. */
export type Pressed = Without<
  Extract<WrittenEntry, { type: 'lock' | 'decision' }>,
  'heard' | 'why'
>

/** Records it like anything else, with the mark that it comes from the page. */
export async function recordPressed(
  folder: string,
  pressed: Pressed,
  at: string
): Promise<void> {
  const entry = { ...pressed, heard: 'review', why: null } as const
  await addTo(folder, entry, () => undefined, at)
}

export {
  keptVideo,
  renderedOf,
  shotsIn,
  spanOf,
  versionsIn,
  type PlannedShot,
  type Shot,
  type Version,
} from './versions'
export { buildingOn, termsOf } from './locks'
export { SCENE_AREAS, stopId, type PlannedStop } from './map'
export { readJson, readShape, repeated } from './shape'
export type { Entry, NewEntry } from './entries'
export type { AreaId } from './map'
export type { State } from './order'
export type { Offer } from './offers'
export type { Policy } from './policy'
export type { Area, Stop, StopState } from './work'
