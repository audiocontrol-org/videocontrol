import { open } from './disk'
import type { Entry } from './entries'
import type { State } from './order'
import type { Policy } from './policy'
import { mapIn, type Area } from './work'

/** What the review website needs to know of a video. */
export interface ProjectView {
  state: State
  policies: readonly Policy[]
  entries: readonly Entry[]
  /** The seven neighborhoods of the work with their stops. */
  map: readonly Area[]
}

export async function openProject(folder: string): Promise<ProjectView> {
  const { own, policies } = await open(folder)
  return {
    state: own.state,
    policies,
    entries: own.record.entries,
    map: await mapIn(own),
  }
}

export {
  keptVideo,
  shotsIn,
  spanOf,
  versionsIn,
  type PlannedShot,
  type Shot,
  type Version,
} from './versions'
export { buildingOn, termsOf } from './locks'
export { stopId, type PlannedStop } from './map'
export { readJson, readShape, repeated } from './shape'
export type { Entry, NewEntry } from './entries'
export type { AreaId } from './map'
export type { State } from './order'
export type { Policy } from './policy'
export type { Area, Stop, StopState } from './work'
