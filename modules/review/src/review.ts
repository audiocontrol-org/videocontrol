/** Reads a video and all that was agreed about it into one review. */
import { join } from 'node:path'
import {
  keptVideo,
  openProject,
  renderedOf,
  repeated,
  SCENE_AREAS,
  shotsIn,
  spanOf,
  termsOf,
  versionsIn,
  type PlannedShot,
  type ProjectView,
  type Stop,
  type Version,
} from '@videocontrol/project'
import { readComments } from '@/commentsFile'
import { decisionOn, lockableOf, isShown } from '@/decisions'
import {
  FOUNDATIONS,
  placeOf,
  readActs,
  readDocument,
  readFoundations,
  readSettings,
  type PlannedScene,
} from '@/files'
import { findingOf, heldBy, openingsOf, sceneStateOf } from '@/opened'
import { markOf } from '@/marks'
import { readRounds } from '@/rounds'
import { scenesOf } from '@/scenes'
import { describeScraps, readScrapbook } from '@/scrapbook'
import { findScrap } from '@/scraps'
import type { WrittenSeen } from '@/seenShape'
import { knownOf, seenIn } from '@/showing'
import { stillPath, timesIn } from '@/stills'
import { stillsOf } from '@/talk'
import { endingOf, endingsOf, PICTURE_TYPES } from '@/types'
import type {
  Agreed,
  Lockable,
  Question,
  Review,
  Scene,
  Seen,
  Shot,
} from '@/view'

export interface Described {
  review: Review
  /** Where each file is that the review names, by its id. */
  files: ReadonlyMap<string, string>
  /** The version that is shown, with the time of each still. */
  shown:
    | { version: Version; video: string; times: readonly number[] }
    | undefined
}

const STAGES: Record<ProjectView['state']['stage'], string> = {
  kickoff: 'Kickoff',
  discovery: 'Discovery',
  direction: 'Design directions',
  making: 'Making',
  rest: 'Finished',
}

/** What people call the stage that a video is at. */
export const stageOf = ({ state }: ProjectView): string => STAGES[state.stage]

/** Throws unless the scenes and the story on the map are the same. */
function checkScenes(
  scenes: readonly PlannedScene[],
  { state }: ProjectView
): void {
  const story = state.stops.filter(({ area }) => area === 'story')
  const extra = scenes.find(({ name }) => !story.some((s) => s.name === name))
  if (extra) {
    throw new Error(
      `review/acts.json has a scene "${extra.name}" that is not in the story on the map. Add it there with an entry "map", or take it out here`
    )
  }
  const missing = story.find(({ name }) => !scenes.some((s) => s.name === name))
  if (missing) {
    throw new Error(
      `The story on the map has "${missing.name}", but review/acts.json has no scene of this name. Add it there with its times`
    )
  }
}

/** Comments and rounds name scenes and shots, so each needs a name of its own. */
function checkNames(file: string, named: readonly { name: string }[]): void {
  const twice = repeated(named.map(({ name }) => name))
  if (twice !== undefined) {
    throw new Error(
      `review/${file} has "${twice}" more than once. Give each a name of its own`
    )
  }
}

function checkShots(
  shots: readonly PlannedShot[],
  scenes: readonly PlannedScene[]
): void {
  checkNames('shots.json', shots)
  for (const { name, from, to, still } of shots) {
    if (still < from || still >= to) {
      throw new Error(
        `review/shots.json: the still of "${name}" must be a time from ${from} to before ${to}, not ${still}`
      )
    }
    if (!scenes.some((scene) => from >= scene.from && from < scene.to)) {
      throw new Error(
        `review/shots.json: "${name}" begins at ${from}, where review/acts.json has no scene`
      )
    }
  }
}

const agreedIn = ({ state, entries }: ProjectView): Agreed[] => {
  const holding = termsOf(state.stops.filter(({ locked }) => locked))
  return entries
    .filter((entry) => holding.has(entry.id) && heldBy(entry).length > 0)
    .map((entry) => ({
      ...{ entry: entry.id, holds: heldBy(entry) },
      ...{ words: entry.words, at: entry.at },
    }))
}

/** Reads the newest version that was kept, if there is one. */
async function shownIn(folder: string, shots: readonly PlannedShot[]) {
  const version = (await versionsIn(folder)).at(-1)
  if (!version) return undefined
  return {
    version,
    video: await keptVideo(folder, version.name),
    times: timesIn(version, shots),
  }
}

/** Whether what was made for a stop is in the version that the page shows. */
async function isInVersion(
  folder: string,
  { made }: Stop,
  version: Version | undefined
): Promise<boolean> {
  if (made === undefined || endingOf(made) !== 'mp4') return true
  const rendered = await renderedOf(join(folder, made))
  return rendered !== undefined && rendered.video === version?.video
}

/** What the director can lock here, without what they cannot see here. */
async function lockableIn(
  folder: string,
  { offers, map }: ProjectView,
  acts: Review['acts'],
  version: Version | undefined
): Promise<readonly Lockable[]> {
  const stops = map.flatMap((area) => area.stops)
  const shown: Lockable[] = []
  for (const lockable of offers.map(lockableOf)) {
    const own = stops.filter(({ id }) => lockable.locks.includes(id))
    const seen = await Promise.all(
      own.map((stop) => isInVersion(folder, stop, version))
    )
    const isSeen = lockable.isAgain || seen.every(Boolean)
    if (!isSeen || !isShown(lockable, { acts })) continue
    const names = new Set(own.map(({ name }) => name))
    const seenOf = {
      stops: own.map(({ id, made, why }) => ({ id, made, why })),
      scenes: scenesOf({ acts }).filter(({ name }) => names.has(name)),
    }
    // A press names the version of the video that was seen
    const files = own
      .flatMap(({ made }) => made ?? [])
      .filter((file) => endingOf(file) !== 'mp4')
    shown.push({ ...lockable, mark: await markOf(folder, seenOf, files) })
  }
  return shown
}

export async function describe(folder: string): Promise<Described> {
  const { title } = await readSettings(folder)
  const [project, acts, shots, foundations, comments, groups] =
    await Promise.all([
      openProject(folder),
      readActs(folder),
      shotsIn(folder),
      readFoundations(folder),
      readComments(folder),
      readScrapbook(folder),
    ])
  const scenes = scenesOf({ acts })
  checkNames('acts.json', scenes)
  checkScenes(scenes, project)
  checkShots(shots, scenes)
  const shown = await shownIn(folder, shots)

  const files = new Map<string, string>()
  const add = (id: string, place: string): string => {
    files.set(id, place)
    return id
  }
  if (shown) add('video.mp4', shown.video)
  const drawn: Shot[] = shots.flatMap((shot, index) =>
    shown?.times.includes(shot.still)
      ? {
          ...{ name: shot.name, from: shot.from, to: shot.to },
          still: shot.still,
          ...{ what: shot.what, alt: shot.alt, words: shot.words },
          picture: add(
            `still-${index + 1}.jpg`,
            stillPath(folder, shown.version.name, shot.still)
          ),
        }
      : []
  )
  const picture = async (path: string, file: string): Promise<string> => {
    const place = await placeOf(folder, path)
    const ending = endingOf(path)
    if (!Object.hasOwn(PICTURE_TYPES, ending)) {
      throw new Error(
        `review/${file}: the page cannot show ${path}. A picture ends in ${endingsOf(PICTURE_TYPES)}`
      )
    }
    return add(`picture-${files.size}.${ending}`, place)
  }
  const show = async (
    written: WrittenSeen,
    file: string,
    who: string
  ): Promise<Seen> => {
    const seen = seenIn(written, groups, who)
    return 'scrap' in seen
      ? seen
      : { ...seen, picture: await picture(seen.picture, file) }
  }

  const stops = project.map
    .filter(({ id }) => SCENE_AREAS.includes(id))
    .flatMap((area) => area.stops)
  const sceneOf = (scene: PlannedScene): Scene => {
    const own = stops.filter(({ name }) => name === scene.name)
    const state = sceneStateOf(own)
    return {
      ...scene,
      state,
      finding: state === 'opened' ? findingOf(own) : undefined,
      shots: drawn.filter(({ from }) => from >= scene.from && from < scene.to),
    }
  }
  const finished = acts.map((act) => ({
    name: act.name,
    scenes: act.scenes.map(sceneOf),
  }))

  const assets = []
  for (const { name, what, alt, picture: path } of foundations.assets)
    assets.push({
      ...{ name, what, alt },
      picture: await picture(path, FOUNDATIONS),
    })
  const questions: Question[] = []
  for (const { about, why, options } of foundations.designs) {
    const designs = []
    for (const { name, fate, ...seen } of options)
      designs.push({
        ...(await show(seen, FOUNDATIONS, `review/${FOUNDATIONS}: "${name}"`)),
        ...{ name, fate },
      })
    questions.push({ about, why, designs })
  }
  const rounds = await readRounds(folder, {
    scenes: scenesOf({ acts: finished }),
    shotNames: shots.map(({ name }) => name),
    ...{ shots: drawn, comments, show },
    decisionOn: (proposal) => decisionOn(project, proposal),
    markOf(value, seen) {
      const own = seen.flatMap(({ scrap }) =>
        scrap === undefined ? [] : (findScrap(groups, scrap) ?? [])
      )
      const paths = [
        ...seen.map(({ picture: path }) => path),
        ...own.map((scrap) => ('file' in scrap ? scrap.file : undefined)),
      ]
      return markOf(
        folder,
        [value, own],
        paths.flatMap((path) => path ?? [])
      )
    },
  })
  // A still can be there before the record knows of it
  const withStills = finished.map((act) => ({
    ...act,
    scenes: act.scenes.map((scene) =>
      scene.state === 'planned' && stillsOf(rounds, scene.name).length > 0
        ? { ...scene, state: 'sketched' as const }
        : scene
    ),
  }))
  const span = shown && spanOf(shown.version.pictures)
  return {
    review: {
      edition: null,
      ...{ title, stage: stageOf(project), map: project.map },
      length: Math.max(scenes.at(-1)?.to ?? 0, span?.to ?? 0),
      video: span && { ...span, version: shown.version.name },
      acts: withStills,
      openings: openingsOf(
        project,
        (scene) =>
          scenesOf({ acts: finished }).find(({ name }) => name === scene)
            ?.shots[0]?.picture
      ),
      agreed: agreedIn(project),
      ...(foundations.story !== undefined && {
        story: await readDocument(folder, foundations.story),
      }),
      documents: await Promise.all(
        foundations.documents.map(async ({ name, note, file }) => ({
          ...{ name, note },
          text: await readDocument(folder, file),
        }))
      ),
      ...{ assets, questions },
      keptBack: 0,
      scrapbook: await describeScraps(folder, groups, add, (id) =>
        knownOf(id, rounds, questions)
      ),
      rounds,
      lockable: await lockableIn(folder, project, withStills, shown?.version),
      entry: project.entries.length,
    },
    files,
    shown,
  }
}
