/** Looks for what is wrong with a project or a video. */
import { errorMessage } from '@videocontrol/video-core'
import type { Opened, Place } from '@/disk'
import { entryIn } from '@/entries'
import { keptVideo, versionsIn } from '@/versions'
import { strayWork } from '@/work'

/** What is private in a repository that strangers can see. */
export const PRIVATE = ['agreements', 'review', 'versions.json']

/** All versions that were ever locked or approved, without repeats. */
export const namedVersions = ({ record }: Place): readonly string[] => [
  ...new Set(
    record.entries.flatMap((entry) =>
      entry.type === 'lock' || entry.type === 'approve'
        ? (entry.version ?? [])
        : []
    )
  ),
]

const BY_HAND = {
  new: 'is new',
  changed: 'was changed',
  gone: 'is gone',
} as const

function filesOf({ unfinished, byHand, folder }: Place): string[] {
  return [
    ...[...unfinished.keys()].map(
      (name) =>
        `${name}.md in ${folder}: its last change did not reach the file. The next entry that is recorded in this folder writes it. If you have put the file back by hand, record a "change" that says so`
    ),
    ...[...byHand].map(
      ([name, what]) =>
        `${name}.md in ${folder} ${BY_HAND[what]} and has no entry. Record a "change" that says so, and why`
    ),
  ]
}

/** Exceptions to what was never agreed, which only a hand can have written. */
function strayExceptions({ own, project, policies }: Opened): string[] {
  const known = new Set([
    ...policies.map(({ name }) => name),
    ...[own, ...(project ? [project] : [])].flatMap(({ record }) =>
      record.entries.flatMap((entry) =>
        entry.type === 'change' ? entry.agreement : []
      )
    ),
  ])
  return own.state.exceptions
    .filter(({ entry }) => !known.has(entry.agreement))
    .map(
      ({ entry }) =>
        `${entryIn(own.file, entry.id)}: an exception to "${entry.agreement}", but nobody agreed on that`
    )
}

/** What is wrong with the videos that something was decided about. */
async function lostVideos(place: Place): Promise<string[]> {
  const problems = namedVersions(place).map((name) =>
    keptVideo(place.folder, name).then(() => [], problemOf)
  )
  // Also reads the list, so that a broken one is found
  const list = versionsIn(place.folder).then(() => [], problemOf)
  return [...new Set((await Promise.all([list, ...problems])).flat())]
}

const problemOf = (error: unknown): string[] => [errorMessage(error)]

/** Returns which of these files or folders Git follows. */
export type TrackedIn = (
  folder: string,
  paths: readonly string[]
) => Promise<string[]>

async function publicFiles(
  { folder, record }: Place,
  trackedIn: TrackedIn
): Promise<string[]> {
  if (!record.open) return []
  return (await trackedIn(folder, PRIVATE)).map(
    (file) =>
      `Git follows ${file}, which is private, and strangers can see this repository. "git rm --cached" makes it stop. What was pushed already can still be seen`
  )
}

/** All problems, in words that say what to do. */
export async function problemsOf(
  opened: Opened,
  trackedIn: TrackedIn
): Promise<string[]> {
  const { own, project } = opened
  const places = project && project !== own ? [own, project] : [own]
  const found = await Promise.all([
    ...places.map(async (place) => filesOf(place)),
    strayExceptions(opened),
    lostVideos(own),
    strayWork(own.folder, own.record.entries).catch(problemOf),
    ...places.map((place) => publicFiles(place, trackedIn)),
  ])
  return found.flat()
}
