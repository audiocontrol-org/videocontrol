/** Rounds: what changed, why, and what people are asked about it. */
import { z } from 'zod'
import { readFrom, text } from '@/files'
import type { Comment, Item, Round, Scene, Shot } from '@/view'

const pictured = { picture: text, alt: text }

const itemShape = z.strictObject({
  /** Stays the same, because comments name it. */
  id: z
    .string()
    .regex(/^[a-z0-9-]+$/, 'has only small letters, digits and "-"'),
  name: text,
  /** The scenes that it is about. None if it is about the whole video. */
  scenes: z.array(text),
  says: text,
  asks: text.optional(),
  /** The numbers of the comments that it answers. */
  answers: z.array(z.int().positive()).optional(),
  /** A shot of the video that shows it, by its name. */
  shot: text.optional(),
  /** Or a picture that is not from the video, such as a sketch. */
  sketch: z.strictObject(pictured).optional(),
  /** How it was. Keep the picture, because its version may be gone. */
  before: z.strictObject(pictured).optional(),
  options: z
    .array(z.strictObject({ name: text, ...pictured }))
    .min(2)
    .optional(),
})

const roundsShape = z.array(
  z.strictObject({
    title: text,
    at: z.iso.date(),
    says: text,
    items: z.array(itemShape).min(1),
  })
)
type WrittenItem = z.output<typeof itemShape>

/** All that a round can refer to. */
interface Known {
  scenes: readonly Scene[]
  /** The names of all shots, and those that the video shows. */
  shotNames: readonly string[]
  shots: readonly Shot[]
  comments: readonly Comment[]
  /** Makes a picture available to the page, and returns its id. */
  picture(path: string, file: string): Promise<string>
}

const FILE = 'rounds.json'

function repeated(names: readonly string[]): string | undefined {
  return names.find((name, index) => names.indexOf(name) !== index)
}

async function readItem(
  item: WrittenItem,
  { scenes, shotNames, shots, comments, picture }: Known
): Promise<Item> {
  const wrong = (what: string) =>
    new Error(`review/${FILE}: "${item.id}" ${what}`)
  const unknown = item.scenes.find((name) =>
    scenes.every((scene) => scene.name !== name)
  )
  if (unknown !== undefined) {
    throw wrong(
      `names the scene "${unknown}", which is not in review/acts.json`
    )
  }
  if (item.shot !== undefined && item.sketch) {
    throw wrong('has a shot and a sketch. It can have one of them')
  }
  if (item.before && item.shot === undefined && !item.sketch) {
    throw wrong('has a picture of before, and no shot or sketch of now')
  }
  const shot = shots.find(({ name }) => name === item.shot)
  if (item.shot !== undefined && !shotNames.includes(item.shot)) {
    throw wrong(
      `names the shot "${item.shot}", which is not in review/shots.json`
    )
  }
  const options = item.options ?? []
  const twice = repeated(options.map(({ name }) => name))
  if (twice !== undefined) throw wrong(`has two options "${twice}"`)
  const pictureOf = async <Named extends { picture: string }>(
    named: Named
  ) => ({
    ...named,
    picture: await picture(named.picture, FILE),
  })
  const shown = shot && { picture: shot.picture, alt: shot.alt }
  const { id, name, says, asks, before } = item
  return {
    ...{ id, name, scenes: item.scenes, says, asks, shot: item.shot },
    answers: (item.answers ?? []).map((number) => {
      const comment = comments.find((one) => one.id === number)
      if (comment) return comment
      throw wrong(`answers the comment ${number}, which is not there`)
    }),
    now: item.sketch ? await pictureOf(item.sketch) : shown,
    before: before && (await pictureOf(before)),
    options: await Promise.all(options.map(pictureOf)),
  }
}

/** All rounds, the oldest first. */
export async function readRounds(
  folder: string,
  known: Known
): Promise<readonly Round[]> {
  const rounds = (await readFrom(folder, FILE, roundsShape)) ?? []
  return Promise.all(
    rounds.map(async ({ title, at, says, items }, index) => {
      const twice = repeated(items.map(({ id }) => id))
      if (twice !== undefined) {
        throw new Error(
          `review/${FILE}: round ${index + 1} has two items "${twice}"`
        )
      }
      return {
        ...{ number: index + 1, title, at, says },
        items: await Promise.all(items.map((item) => readItem(item, known))),
      }
    })
  )
}
