/** Versions of a rendered video, each under a name that stays. */
import { constants } from 'node:fs'
import { copyFile, mkdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  fingerprintOf,
  ifThere,
  readIfThere,
  renderedPath,
  writeJson,
  writeWhole,
  type Rendered,
} from '@videocontrol/command'
import { z } from 'zod'
import { readJson, readShape } from './shape'

const fingerprint = z.string().regex(/^[0-9a-f]{64}$/, 'must be a SHA-256')

const renderedShape = z.strictObject({
  video: fingerprint,
  sources: z
    .strictObject({ commit: z.string(), changed: z.boolean() })
    .nullable(),
  files: z.record(z.string(), fingerprint),
  pictures: z.strictObject({
    first: z.int().nonnegative(),
    count: z.int().positive(),
    frameRate: z.number().positive(),
  }),
}) satisfies z.ZodType<Rendered>

/** Times are in seconds of the song. */
const shotShape = z.strictObject({
  name: z.string(),
  from: z.number(),
  to: z.number(),
})
const shotsShape = z.array(shotShape)

/** A shot as the file of all shots has it, for those who look at the video. */
const plannedShotShape = shotShape.extend({
  /** The time of the picture that stands for it. */
  still: z.number(),
  what: z.string().regex(/\S/),
  /** What is in the picture, for people who cannot see it. */
  alt: z.string().regex(/\S/),
  /** The words that are sung. */
  words: z.string().optional(),
})
export type PlannedShot = z.output<typeof plannedShotShape>

const versionsShape = z.array(
  renderedShape.extend({
    name: z.string(),
    at: z.iso.datetime(),
    shots: shotsShape,
  })
)

export type Shot = z.output<typeof shotShape>

export interface Version extends Rendered {
  /** The first characters of `video`. */
  name: string
  at: string
  shots: Shot[]
}

const NAME_LENGTH = 12

const listFile = (folder: string): string => join(folder, 'versions.json')
const keptPath = (folder: string, name: string): string =>
  join(folder, 'versions', `${name}.mp4`)

export const readVersions = (text: string, file: string): readonly Version[] =>
  readShape(versionsShape, readJson(text, file), file)

/** All versions of the video in a folder. */
export async function versionsIn(folder: string): Promise<readonly Version[]> {
  const file = listFile(folder)
  const text = await readIfThere(file)
  return text === undefined ? [] : readVersions(text, file)
}

/** Returns the same list if the video is in it already. */
export function addVersion(
  versions: readonly Version[],
  version: Version
): readonly Version[] {
  const same = versions.find(({ name }) => name === version.name)
  if (!same) return [...versions, version]
  if (same.video === version.video) return versions
  throw new Error(
    `Another video has the name ${version.name} already. Render this one again with any small change`
  )
}

/** What "videocontrol render" has written about a video, if it is there. */
export async function renderedOf(video: string): Promise<Rendered | undefined> {
  const file = renderedPath(video)
  const text = await readIfThere(file)
  return text === undefined
    ? undefined
    : readShape(renderedShape, readJson(text, file), file)
}

/** Reads what "videocontrol render" has written, and compares the video. */
async function readRendered(video: string): Promise<Rendered> {
  const file = renderedPath(video)
  const rendered = await renderedOf(video)
  if (rendered === undefined) {
    throw new Error(
      `There is no ${file}, which says what the video was made from. Render it again`
    )
  }
  if ((await fingerprintOf(video)) !== rendered.video) {
    throw new Error(
      `${video} is not the video that ${file} belongs to. Render it again`
    )
  }
  return rendered
}

/** All shots that are planned for the video in a folder. */
export async function shotsIn(folder: string): Promise<readonly PlannedShot[]> {
  const file = join(folder, 'review/shots.json')
  const text = await readIfThere(file)
  return text === undefined
    ? []
    : readShape(z.array(plannedShotShape), readJson(text, file), file)
}

/** What a video shows, in seconds of the song. */
export const spanOf = ({
  first,
  count,
  frameRate,
}: Rendered['pictures']): { from: number; to: number } => ({
  from: first / frameRate,
  to: (first + count) / frameRate,
})

/** Copies the video, unless a good copy is there. */
async function copy(video: string, kept: string, print: string) {
  if ((await ifThere(fingerprintOf(kept))) === print) return
  await writeWhole(kept, async (unfinished) => {
    // Takes no room where the disk can share it between two files
    await copyFile(video, unfinished, constants.COPYFILE_FICLONE)
    if ((await fingerprintOf(unfinished)) !== print) {
      throw new Error(`${video} was changed while it was copied. Try again`)
    }
  })
}

/** Makes a version of a rendered video, with a copy that stays. */
export async function keepVideo(
  folder: string,
  video: string,
  at: string
): Promise<{ version: Version; isNew: boolean }> {
  const rendered = await readRendered(video)
  const name = rendered.video.slice(0, NAME_LENGTH)
  const span = spanOf(rendered.pictures)
  const shots = (await shotsIn(folder))
    .filter(({ from, to }) => from < span.to && to > span.from)
    .map(({ name, from, to }) => ({ name, from, to }))
  const before = await versionsIn(folder)
  const versions = addVersion(before, { name, at, ...rendered, shots })
  await mkdir(join(folder, 'versions'), { recursive: true })
  await copy(video, keptPath(folder, name), rendered.video)
  const isNew = versions !== before
  if (isNew) {
    await writeJson(listFile(folder), versions)
  }
  const version = versions.find((one) => one.name === name)
  if (!version) throw new Error(`The version ${name} was not added`)
  return { version, isNew }
}

/** Whether there is a copy of a version, whatever is in it. */
export const isKept = async (folder: string, name: string): Promise<boolean> =>
  (await ifThere(stat(keptPath(folder, name)))) !== undefined

/** The path of the copy of a version. Throws if it is not as it was. */
export async function keptVideo(folder: string, name: string): Promise<string> {
  const version = (await versionsIn(folder)).find((one) => one.name === name)
  if (!version) {
    throw new Error(
      `There is no version ${name}. "videocontrol-project keep video.mp4" makes one of a video`
    )
  }
  const kept = keptPath(folder, name)
  const print = await ifThere(fingerprintOf(kept))
  if (print === version.video) return kept
  throw new Error(
    print === undefined
      ? `${kept} is gone. Put it back from a copy that you have elsewhere`
      : `${kept} was changed, so it is no longer what was kept. Put it back from a copy that you have elsewhere`
  )
}
