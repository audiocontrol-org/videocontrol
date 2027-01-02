/** What people write about a video: how it is read and checked. */
import { readShape } from '@videocontrol/project'
import { z } from 'zod'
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
  z.strictObject({ type: z.literal('scrap'), scrap: z.string() }),
  z.strictObject({ type: z.literal('video') }),
]) satisfies z.ZodType<About>

export const keyShape = z.string().regex(/^[0-9a-f]{64}$/, 'is no key')

/** What the page sends. All else comes from the gate. */
const sentShape = z.strictObject({
  about: aboutShape,
  kind: z.enum([...REMARKS, 'text', ...CHOICES]),
  /** The name of the option, if the kind is "choice". */
  option: z.string().nullable(),
  text: z.string().max(LONGEST_TEXT),
  moment: z.int().nonnegative().optional(),
  version: z.string().nullable(),
  edition: z.string().nullable(),
  key: keyShape,
}) satisfies z.ZodType<Sent>

/** As the project keeps it. */
export const commentShape = sentShape.omit({ edition: true }).extend({
  id: z.int().positive(),
  at: z.iso.datetime(),
  by: z.strictObject({
    id: z.string(),
    name: z.string(),
    isDirector: z.boolean(),
  }),
  key: keyShape.optional(),
})
export const commentsShape = z.array(commentShape) satisfies z.ZodType<
  Comment[]
>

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
  if (['dislike', 'taken back'].includes(sent.kind) && text !== '') {
    throw new Error('The comment is a thumb, and its words come on their own')
  }
  if (
    sent.moment !== undefined &&
    (sent.about.type !== 'video' || text === '')
  ) {
    throw new Error('The comment has a time, but no words about the video')
  }
  return { ...sent, text }
}
