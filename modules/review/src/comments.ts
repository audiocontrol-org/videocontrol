/** What people wrote about a video: how it is read, checked and kept. */
import { join } from 'node:path'
import { readIfThere, writeJson } from '@videocontrol/command'
import { readJson, readShape } from '@videocontrol/project'
import { z } from 'zod'
import { reviewIn } from '@/files'
import { CHOICES, LONGEST_TEXT, REMARKS } from '@/talk'
import type { About, Comment, Sent } from '@/view'

const aboutShape = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('item'),
    /** The number of the round, from 1. */
    round: z.int().positive(),
    item: z.string(),
  }),
  z.strictObject({ type: z.literal('shot'), shot: z.string() }),
  z.strictObject({ type: z.literal('scene'), scene: z.string() }),
  z.strictObject({ type: z.literal('video') }),
]) satisfies z.ZodType<About>

/** What the page sends. All else comes from the gate. */
const sentShape = z.strictObject({
  about: aboutShape,
  kind: z.enum([...REMARKS, 'text', ...CHOICES]),
  /** The name of the option, if the kind is "choice". */
  option: z.string().nullable(),
  text: z.string().max(LONGEST_TEXT),
  version: z.string().nullable(),
}) satisfies z.ZodType<Sent>

const commentsShape = z.array(
  sentShape.extend({
    id: z.int().positive(),
    at: z.iso.datetime(),
    by: z.strictObject({
      id: z.string(),
      name: z.string(),
      isDirector: z.boolean(),
    }),
  })
) satisfies z.ZodType<Comment[]>

/** Without what cannot be seen, which could hide something from a reader. */
const visibleText = (text: string): string =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    // Emoji of several signs need the joiner
    .replace(/[^\P{C}\n\u200d]/gu, '')
    .trim()

/** Reads what a page has sent. Throws if it is not a comment. */
export function readSent(value: unknown): Sent {
  const sent = readShape(sentShape, value, 'The comment')
  if ((sent.kind === 'choice') !== (sent.option !== null)) {
    throw new Error(
      'The comment needs an option if it is a choice, and only then'
    )
  }
  const text = visibleText(sent.text)
  if (sent.kind === 'text' && text === '') {
    throw new Error('The comment says nothing')
  }
  return { ...sent, text }
}

const fileIn = (folder: string): string =>
  join(reviewIn(folder), 'comments.json')

export async function readComments(
  folder: string
): Promise<readonly Comment[]> {
  const file = fileIn(folder)
  const text = await readIfThere(file)
  return text === undefined
    ? []
    : readShape(commentsShape, readJson(text, file), file)
}

/** Adds one at the end, with the next number. One at a time. */
export async function addComment(
  folder: string,
  comment: Omit<Comment, 'id'>
): Promise<void> {
  const comments = await readComments(folder)
  const id = Math.max(0, ...comments.map((one) => one.id)) + 1
  await writeJson(fileIn(folder), [...comments, { id, ...comment }])
}
