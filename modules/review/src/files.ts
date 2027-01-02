/** The files of a review, which a person or an agent writes. */
import { realpath, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { ifThere, pathInside, readIfThere } from '@videocontrol/command'
import { readJson, readShape } from '@videocontrol/project'
import { z } from 'zod'
import { seenShape, text } from '@/seenShape'
import { scenesOf } from '@/scenes'
import { videoName } from '@/section'

const time = z.number().nonnegative()

export const FOUNDATIONS = 'foundations.json'

const onlineShape = z.strictObject({
  /** The name of the video in its address. */
  video: videoName,
  /** The file that describes the place, seen from the folder of the video. */
  place: text,
  /** Sends a smaller copy of the video. */
  smaller: z.boolean().optional(),
})
const HOW_ONLINE =
  'names the video and a file now, which all videos share: { "video": "paper-boat", "place": "../../online.json" }. Put "driver", "site" and "ways" into that file'

const settingsShape = z.strictObject({
  title: text,
  /** Where it is published. */
  online: z
    .looseObject({})
    .refine((online) => !('driver' in online), HOW_ONLINE)
    .pipe(onlineShape)
    .optional(),
})

/** What describes a place. The driver reads the rest by itself. */
const placeShape = z.looseObject({
  driver: text,
  /** Where files go, if they do not go to the place itself. */
  files: z.looseObject({ at: text }).optional(),
})

const sceneShape = z.strictObject({
  name: text,
  from: time,
  to: time,
  what: text,
})
const actsShape = z.array(
  z.strictObject({ name: text.nullable(), scenes: z.array(sceneShape).min(1) })
)
export type PlannedAct = z.output<typeof actsShape>[number]
export type PlannedScene = z.output<typeof sceneShape>

const foundationsShape = z.strictObject({
  /** The document with the story, which has a page of its own. */
  story: text.optional(),
  documents: z.array(
    z.strictObject({ name: text, note: text.optional(), file: text })
  ),
  assets: z.array(
    z.strictObject({ name: text, picture: text, alt: text, what: text })
  ),
  /** Each question with all designs that were looked at for it. */
  designs: z.array(
    z.strictObject({
      about: text,
      why: text,
      options: z
        .array(
          z.strictObject({
            ...{ name: text, ...seenShape },
            fate: z.enum(['chosen', 'not chosen', 'open']),
          })
        )
        .min(1),
    })
  ),
})
export type Foundations = z.output<typeof foundationsShape>

export const reviewIn = (folder: string): string => join(folder, 'review')

/** A file of the review that may not be there yet. */
export async function readFrom<Shape extends z.ZodType>(
  folder: string,
  name: string,
  shape: Shape
): Promise<z.output<Shape> | undefined> {
  const file = join(reviewIn(folder), name)
  const content = await readIfThere(file)
  return content === undefined
    ? undefined
    : readShape(shape, readJson(content, file), file)
}

export async function readSettings(
  folder: string
): Promise<z.output<typeof settingsShape>> {
  const settings = await readFrom(folder, 'review.json', settingsShape)
  if (settings) return settings
  throw new Error(
    `There is no review in ${folder}. "videocontrol-review init" starts one there`
  )
}

/** Reads the file that describes the place of a video. */
export async function readPlace(
  folder: string,
  { place }: z.output<typeof onlineShape>
): Promise<z.output<typeof placeShape>> {
  const file = join(folder, place)
  const content = await readIfThere(file)
  if (content === undefined) {
    throw new Error(
      `There is no ${file}, which review/review.json names as the place to publish. The README of videocontrol-review shows what is in it`
    )
  }
  return readShape(placeShape, readJson(content, file), file)
}

function checkTimes(scenes: readonly PlannedScene[]): void {
  scenes.forEach(({ name, from, to }, index) => {
    const before = scenes.at(index - 1)
    if (from >= to) {
      throw new Error(`review/acts.json: "${name}" ends before it begins`)
    }
    if (index > 0 && before && before.to > from) {
      throw new Error(
        `review/acts.json: "${name}" begins before "${before.name}" has ended`
      )
    }
  })
}

/** The acts of the video. None are there before the scenes are agreed. */
export async function readActs(folder: string): Promise<readonly PlannedAct[]> {
  const acts = (await readFrom(folder, 'acts.json', actsShape)) ?? []
  checkTimes(scenesOf({ acts }))
  return acts
}

export const readFoundations = async (folder: string): Promise<Foundations> =>
  (await readFrom(folder, FOUNDATIONS, foundationsShape)) ?? {
    ...{ documents: [], assets: [], designs: [] },
  }

/**
 * The real place of a file that a review names. Whatever is named can be seen on
 * the page, so it has to lie in the folder of the video, also behind a link.
 * Undefined if it is not there.
 */
export async function placeIfThere(
  folder: string,
  path: string
): Promise<string | undefined> {
  const place = await ifThere(realpath(join(folder, path)))
  const root = await realpath(folder)
  if (pathInside(folder, path) === undefined) {
    throw new Error(`"${path}" lies outside of ${folder}. Put it there first`)
  }
  if (place === undefined) return undefined
  if (pathInside(root, relative(root, place)) !== undefined) return place
  throw new Error(`"${path}" is a link that leads out of ${folder}`)
}

/** The same, for a file that has to be there. */
export async function placeOf(folder: string, path: string): Promise<string> {
  const place = await placeIfThere(folder, path)
  if (place !== undefined) return place
  throw new Error(`The review names ${path}, which is not in ${folder}`)
}

export const readDocument = async (
  folder: string,
  path: string
): Promise<string> => readFile(await placeOf(folder, path), 'utf8')
