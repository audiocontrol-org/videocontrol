/** The kinds of entries in a record, and how they are read. */
import { errorMessage } from '@videocontrol/video-core'
import { z } from 'zod'
import { STAGES } from '@/policy'
import { readShape } from '@/shape'

const text = z.string().regex(/\S/, 'must not be empty')
const number = z.int().positive()

/** What every entry has. `why` is null if nobody gave a reason. */
const said = {
  heard: z.enum(['chat', 'review']),
  words: text,
  why: text.nullable(),
}

const plain = [
  z.strictObject({
    ...said,
    type: z.literal('stage'),
    stage: z.enum(['discovery', 'direction', 'making']),
  }),
  z.strictObject({
    ...said,
    type: z.literal('response'),
    /** The one entry that names a person. */
    by: text,
    to: z.union([
      z.strictObject({ proposal: number }),
      z.strictObject({ version: text }),
    ]),
    answer: text,
  }),
  z.strictObject({
    ...said,
    type: z.literal('lock'),
    settled: z.array(text).min(1),
    version: text.nullable(),
  }),
  z.strictObject({
    ...said,
    type: z.literal('proposal'),
    element: text,
    recommends: text,
    asks: text,
  }),
  z.strictObject({
    ...said,
    type: z.literal('decision'),
    element: text,
    /** The number of the proposal, or null if there was none. */
    proposal: number.nullable(),
    decided: text,
    turnedDown: z.array(text),
  }),
  z.strictObject({
    ...said,
    type: z.literal('go-back'),
    to: z.enum(STAGES),
    opens: z.array(number),
  }),
  z.strictObject({ ...said, type: z.literal('confirm'), confirms: number }),
  z.strictObject({ ...said, type: z.literal('approve'), version: text }),
] as const

const answer = z.strictObject({
  ...said,
  type: z.literal('answer'),
  policy: text,
  question: text,
  answer: text,
})

const exception = z.strictObject({
  ...said,
  type: z.literal('exception'),
  policy: text,
  case: text,
  /** The one entry that it lets through. */
  lets: z
    .strictObject({
      type: z.enum(['lock', 'decision', 'proposal']),
      element: text.optional(),
    })
    .optional(),
})

const change = z.strictObject({
  ...said,
  type: z.literal('change'),
  policy: text,
  in: z.enum(['project', 'video']),
  /** The text of its file from now on, or null if it is left out. */
  after: z.string().nullable(),
})

/** An entry as a person writes it. */
const writtenShape = z.discriminatedUnion('type', [
  ...plain,
  answer,
  exception,
  change,
])

/** The same with what the tool fills in. */
const newEntryShape = z.discriminatedUnion('type', [
  ...plain,
  /** The question as it was asked. */
  answer.extend({ asked: text }),
  /** The fingerprint of the policy as it was. */
  exception.extend({ agreed: text }),
  change.extend({ before: z.string().nullable() }),
])

const savedShape = z.looseObject({ id: number, at: z.iso.datetime() })

const recordShape = z.strictObject({
  kind: z.enum(['project', 'video']),
  /** Whether strangers can see the repository. */
  open: z.boolean(),
  /** The fingerprint of each policy in this folder. */
  policies: z.record(z.string(), z.string()),
  entries: z.array(z.unknown()),
})

export type WrittenEntry = z.output<typeof writtenShape>
export type NewEntry = z.output<typeof newEntryShape>
export type EntryType = NewEntry['type']
export type Entry<Type extends EntryType = EntryType> = Extract<
  NewEntry,
  { type: Type }
> & { id: number; at: string }

export interface RecordFile extends Omit<
  z.output<typeof recordShape>,
  'entries'
> {
  entries: readonly Entry[]
}

export const ENTRY_TYPES: readonly EntryType[] = newEntryShape.options.map(
  ({ shape }) => shape.type.value
)

function readJson(content: string, where: string): unknown {
  try {
    return JSON.parse(content)
  } catch (error) {
    throw new Error(`${where} is not valid JSON: ${errorMessage(error)}`)
  }
}

/** How an entry is named in what people read. */
export const entryIn = (file: string, id: number): string =>
  `${file}, entry ${id}`

function readEntry(value: unknown, id: number, file: string): Entry {
  const where = entryIn(file, id)
  const { id: given, at, ...rest } = readShape(savedShape, value, where)
  if (given !== id) {
    throw new Error(
      `${file} has the number ${given} where entry ${id} should be. The entries are numbered 1, 2, 3 without a gap`
    )
  }
  return { ...readShape(newEntryShape, rest, where), id, at }
}

/** Reads a record from the text of its file. */
export function readRecord(content: string, file: string): RecordFile {
  const record = readShape(recordShape, readJson(content, file), file)
  return {
    ...record,
    entries: record.entries.map((entry, index) =>
      readEntry(entry, index + 1, file)
    ),
  }
}

/** Reads an entry that is to be added. */
export function readNewEntry(content: string, file: string): WrittenEntry {
  const value = readJson(content, file)
  const { by, type } = readShape(
    z.looseObject({ by: z.unknown(), type: z.unknown() }).partial(),
    value,
    file
  )
  if (by !== undefined && type !== 'response') {
    throw new Error(
      `${file} has a "by". Only a "response" names a person: it keeps what somebody else said, and binds nobody`
    )
  }
  return readShape(writtenShape, value, file)
}
