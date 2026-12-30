/** How far the work is, which is ours to say, and the map that comes of it. */
import { stat } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import { ifThere, readIfThere, writeJson } from '@videocontrol/command'
import { z } from 'zod'
import { agreementsIn, type Place } from '@/disk'
import type { Entry } from '@/entries'
import {
  AREAS,
  findStop,
  stopId,
  stopsAddedBy,
  type AreaId,
  type PlannedStop,
} from '@/map'
import { readJson, readShape } from '@/shape'

const workShape = z.strictObject({
  /** The stop where the work is. */
  here: z.string().nullable(),
  /** The path of what was made, for each stop that is made. */
  made: z.record(z.string(), z.string()),
})
export type Work = z.output<typeof workShape>

export type StopState = 'settled' | 'here' | 'made' | 'open'

export interface Stop {
  /** Such as "renders/Chorus 1". */
  id: string
  name: string
  state: StopState
  /** From the folder of the video, with "/" on every system. */
  made: string | undefined
  /** It came after something there was settled, and is not settled itself. */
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
    ? { here: null, made: {} }
    : readShape(workShape, readJson(text, file), file)
}

/** All neighborhoods with their stops. */
export const mapOf = (
  stops: readonly PlannedStop[],
  { here, made }: Work
): readonly Area[] =>
  AREAS.map((area) => ({
    id: area,
    title: TITLES[area],
    stops: stops
      .filter((stop) => stop.area === area)
      .map(({ name, settled, added }) => {
        const id = stopId({ area, name })
        const path: string | undefined = made[id]
        const state = settled
          ? 'settled'
          : here === id
            ? 'here'
            : path === undefined
              ? 'open'
              : 'made'
        return { id, name, state, made: path, added: added && !settled }
      }),
  }))

/** The map of a video. A project of several videos has none. */
export const mapIn = async ({
  folder,
  record,
  state,
}: Place): Promise<readonly Area[]> =>
  record.kind === 'video' ? mapOf(state.stops, await readWork(folder)) : []

/** The path from the folder of the video, once it is sure that it is there. */
async function pathIn(folder: string, made: string): Promise<string> {
  const path = relative(folder, resolve(folder, made)).split(sep).join('/')
  if (path === '' || path === '..' || path.startsWith('../')) {
    throw new Error(`${made} lies outside of ${folder}. Put it there first`)
  }
  if (await ifThere(stat(join(folder, path)))) return path
  throw new Error(`There is no ${path} in ${folder}`)
}

/** Says where the work is, and with `made` that the thing is there to look at. */
export async function writeWork(
  folder: string,
  stops: readonly PlannedStop[],
  { stop: id, made }: { stop: string; made: string | undefined }
): Promise<void> {
  if (findStop(stops, id).settled) {
    throw new Error(
      `"${id}" is settled. Reopen it first, with an entry "map", if the director wants to`
    )
  }
  const before = await readWork(folder)
  const news = made === undefined ? {} : { [id]: await pathIn(folder, made) }
  await writeJson(workPath(folder), {
    here: id,
    made: { ...before.made, ...news },
  } satisfies Work)
}

/** Stops that only a hand can have written there. */
export async function strayWork(
  folder: string,
  entries: readonly Entry[]
): Promise<string[]> {
  const known = new Set(entries.flatMap(stopsAddedBy))
  const { here, made } = await readWork(folder)
  const named = new Set([
    ...(here === null ? [] : [here]),
    ...Object.keys(made),
  ])
  return [...named]
    .filter((id) => !known.has(id))
    .map((id) => `${workPath(folder)}: "${id}" was never on the map`)
}
