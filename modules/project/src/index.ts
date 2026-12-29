import { open } from '@/disk'
import type { Entry } from '@/entries'
import type { State } from '@/order'
import type { Policy } from '@/policy'

/** What the review website needs to know of a video. */
export interface ProjectView {
  state: State
  policies: readonly Policy[]
  entries: readonly Entry[]
}

export async function openProject(folder: string): Promise<ProjectView> {
  const { own, policies } = await open(folder)
  return { state: own.state, policies, entries: own.record.entries }
}

export { keptVideo, versionsIn, type Shot, type Version } from '@/versions'
export type { Entry, NewEntry } from '@/entries'
export type { State } from '@/order'
export type { Policy } from '@/policy'
