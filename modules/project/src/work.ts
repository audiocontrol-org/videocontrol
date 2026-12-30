/** How far the work is, which is ours to say, and the map that comes of it. */
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  ifThere,
  pathInside,
  readIfThere,
  writeJson,
} from '@videocontrol/command'
import { z } from 'zod'
import { causeToExamine, lookAt, type Look } from './examine'
import { agreementsIn, type Place } from './disk'
import type { Entry } from './entries'
import {
  AREAS,
  findStop,
  stopId,
  stopsAddedBy,
  type AreaId,
  type PlannedStop,
} from './map'
import { readJson, readShape } from './shape'

const workShape = z.strictObject({
  /** The stop where the work is. */
  here: z.string().nullable(),
  /** What was made for a stop, and the number of the newest entry at that time. */
  made: z.record(
    z.string(),
    z.strictObject({ file: z.string(), after: z.int().nonnegative() })
  ),
  /** What we found when we examined a stop after the change in entry `about`. */
  findings: z.record(
    z.string(),
    z.strictObject({
      about: z.int().positive(),
      fits: z.boolean(),
      why: z.string().regex(/\S/),
    })
  ),
})
export type Work = z.output<typeof workShape>

/** `opened` was locked and is to be changed, `open` is still to come. */
export type StopState = 'locked' | 'opened' | Look | 'made' | 'open'

export interface Stop {
  /** Such as "renders/Chorus 1". */
  id: string
  name: string
  state: StopState
  /** Whether the work is there. A stop that is locked is behind us. */
  here: boolean
  /** From the folder of the video, with "/" on every system. */
  made: string | undefined
  /** Why it still fits or has to change, if that is its state. */
  why: string | undefined
  /** It came after something there was locked, and was never locked itself. */
  added: boolean
}

export interface Area {
  id: AreaId
  title: string
  stops: readonly Stop[]
}

const TITLES: Record<AreaId, string> = {
  kickoff: 'Kickoff',
  concept: 'Concept',
  discovery: 'Discovery',
  directions: 'Design directions',
  story: 'Story',
  storyboard: 'Storyboard',
  renders: 'Renders',
}

const workPath = (folder: string): string =>
  join(agreementsIn(folder), 'work.json')

/** Reads how far the work on a video is. Before it begins, there is no file. */
export async function readWork(folder: string): Promise<Work> {
  const file = workPath(folder)
  const text = await readIfThere(file)
  return text === undefined
    ? { here: null, made: {}, findings: {} }
    : readShape(workShape, readJson(text, file), file)
}

/** All neighborhoods with their stops. */
export const mapOf = (
  stops: readonly PlannedStop[],
  work: Work
): readonly Area[] =>
  AREAS.map((area) => ({
    id: area,
    title: TITLES[area],
    stops: stops
      .filter((stop) => stop.area === area)
      .map((stop) => {
        const id = stopId(stop)
        const file = work.made[id]?.file
        const state = stateOfStop(stop, work)
        const isFound = state === 'fits' || state === 'change'
        return {
          ...{ id, name: stop.name, made: file, state },
          why: isFound ? work.findings[id].why : undefined,
          here: !stop.locked && work.here === id,
          added: stop.added && stop.terms === undefined,
        }
      }),
  }))

function stateOfStop(stop: PlannedStop, work: Work): StopState {
  if (stop.locked) return 'locked'
  const look = lookAt(stop, work)
  if (look) return look
  if (work.made[stopId(stop)] && stop.openedBy === undefined) return 'made'
  return stop.terms === undefined ? 'open' : 'opened'
}

/** The map of a video. A project of several videos has none. */
export const mapIn = async ({
  folder,
  record,
  state,
}: Place): Promise<readonly Area[]> =>
  record.kind === 'video' ? mapOf(state.stops, await readWork(folder)) : []

/** The path from the folder of the video, once it is sure that it is there. */
async function pathIn(folder: string, made: string): Promise<string> {
  const path = pathInside(folder, made)
  if (path === undefined) {
    throw new Error(`${made} lies outside of ${folder}. Put it there first`)
  }
  if (await ifThere(stat(join(folder, path)))) return path
  throw new Error(`There is no ${path} in ${folder}`)
}

/** Says where the work is, and with `made` that the thing is there to look at. */
export async function writeWork(
  { folder, record, state }: Place,
  { stop: id, made }: { stop: string; made: string | undefined }
): Promise<void> {
  if (findStop(state.stops, id).locked) {
    throw new Error(
      `"${id}" is locked. Open it first, with an entry "open", if the director wants to`
    )
  }
  const work = await readWork(folder)
  const after = record.entries.length
  const news =
    made === undefined
      ? {}
      : { [id]: { file: await pathIn(folder, made), after } }
  await writeJson(workPath(folder), {
    ...work,
    here: id,
    made: { ...work.made, ...news },
  } satisfies Work)
}

/** Writes down whether a stop still fits after a change below it. */
export async function writeFinding(
  { folder, state }: Place,
  { stop: id, fits, why }: { stop: string; fits: boolean; why: string }
): Promise<void> {
  const work = await readWork(folder)
  const about = causeToExamine(state.stops, id, work)
  await writeJson(workPath(folder), {
    ...work,
    findings: { ...work.findings, [id]: { about, fits, why } },
  } satisfies Work)
}

/** Stops that only a hand can have written there. */
export async function strayWork(
  folder: string,
  entries: readonly Entry[]
): Promise<string[]> {
  const known = new Set(entries.flatMap(stopsAddedBy))
  const { here, made, findings } = await readWork(folder)
  const named = new Set([
    ...(here === null ? [] : [here]),
    ...Object.keys(made),
    ...Object.keys(findings),
  ])
  return [...named]
    .filter((id) => !known.has(id))
    .map((id) => `${workPath(folder)}: "${id}" was never on the map`)
}
