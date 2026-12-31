/** Finds the videos that lie beside each other in a folder. */
import { readdir, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { ifThere } from '@videocontrol/command'
import { openProject } from '@videocontrol/project'
import { readSettings, reviewIn } from '@/files'
import { stageOf } from '@/review'
import { isName, LONGEST_NAME } from '@/section'
import { byTitle } from '@/videos'
import type { VideoHere } from '@/videosHere'

/** What cannot be looked into has none, whatever lies beside a video. */
const hasReview = (folder: string): Promise<boolean> =>
  stat(join(reviewIn(folder), 'review.json')).then(
    (found) => found.isFile(),
    () => false
  )

/** Undefined for one that cannot be read. Its page says what is wrong. */
const settingsOf = (folder: string) =>
  readSettings(folder).catch(() => undefined)

/** The folder around a video. Without a review, it is one with videos itself. */
export const libraryOf = async (folder: string): Promise<string> =>
  (await hasReview(folder)) ? dirname(folder) : folder

/** A name for the address of a video that was given none. */
export function nameFor(folder: string, taken: readonly string[]): string {
  const plain = folder
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const name = isName(plain.slice(0, LONGEST_NAME))
    ? plain
    : ['video', plain].filter(Boolean).join('-')
  for (let count = 1; ; count += 1) {
    const end = count === 1 ? '' : `-${count}`
    const free = `${name.slice(0, LONGEST_NAME - end.length)}${end}`
    if (!taken.includes(free)) return free
  }
}

/** The folders of all videos that have a review, by their names. */
export async function findVideos(
  library: string
): Promise<ReadonlyMap<string, string>> {
  const names = (await ifThere(readdir(library))) ?? []
  const beside = names.map((name) => join(library, name))
  const found = []
  for (const folder of beside.sort()) {
    if (!(await hasReview(folder))) continue
    const settings = await settingsOf(folder)
    found.push({ folder, name: settings?.online?.video })
  }
  const videos = new Map<string, string>()
  // The name that somebody chose goes first
  for (const { folder, name } of [
    ...found.filter((one) => one.name !== undefined),
    ...found.filter((one) => one.name === undefined),
  ])
    videos.set(nameFor(name ?? basename(folder), [...videos.keys()]), folder)
  return videos
}

async function videoAt(name: string, folder: string): Promise<VideoHere> {
  const settings = await settingsOf(folder)
  const project = await openProject(folder).catch(() => undefined)
  return {
    ...{ name, title: settings?.title ?? basename(folder) },
    stage:
      settings && project
        ? stageOf(project)
        : 'Something is wrong with its files',
  }
}

/** What the list says of them. */
export const listVideos = async (
  videos: ReadonlyMap<string, string>
): Promise<readonly VideoHere[]> =>
  byTitle(
    await Promise.all(
      [...videos].map(([name, folder]) => videoAt(name, folder))
    )
  )
