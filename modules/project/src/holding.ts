/** Which policies hold for a video. */
import type { RecordFile } from './entries'
import type { Policy } from './policy'

/** A folder "agreements", of a project or of a video. */
export interface Folder {
  record: RecordFile
  policies: readonly Policy[]
}

/** The names that a folder has left out on purpose, by its last change of each. */
export function leftOut({ record }: Pick<Folder, 'record'>): Set<string> {
  const names = new Set<string>()
  for (const entry of record.entries) {
    if (entry.type !== 'change') continue
    if (entry.after === null) names.add(entry.agreement)
    else names.delete(entry.agreement)
  }
  return names
}

/** Those of the video win. One that the video has left out does not hold. */
export function holding(
  video: Folder,
  project: Folder | undefined
): readonly Policy[] {
  const own = new Set(video.policies.map(({ name }) => name))
  const left = leftOut(video)
  const theirs = (project?.policies ?? []).filter(
    ({ name }) => !own.has(name) && !left.has(name)
  )
  return [...theirs, ...video.policies].sort((a, b) =>
    a.name < b.name ? -1 : 1
  )
}
