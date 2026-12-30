/** The kinds of entries in a record, and how they are read. */
import { z } from 'zod'
import { AREAS } from './map'
import { policyName } from './policy'
import { readJson, readShape } from './shape'

const text = z.string().regex(/\S/, 'must not be empty')
const number = z.int().positive()

/** What every entry has. `why` is null if nobody gave a reason. */
const said = {
  heard: z.enum(['chat', 'review']),
  words: text,
  why: text.nullable(),
}

/** The scenes that a design is for, if it is not for all of them. */
const scenes = z.array(text).min(1).optional()

/** Nothing is different, so nothing that builds on it has to be examined. */
const unchanged = z.literal(true).optional()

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
  /** Opens the locks of these stops, and of all that build on them. */
  z.strictObject({
    ...said,
    type: z.literal('open'),
    opens: z.array(text).min(1),
  }),
  z.strictObject({ ...said, type: z.literal('approve'), version: text }),
  z.strictObject({
    ...said,
    type: z.literal('map'),
    adds: z
      .array(
        z.strictObject({
          area: z.enum(AREAS),
          name: text,
          /** The name of the one that it comes before. */
          before: text.optional(),
          scenes,
        })
      )
      .optional(),
    /** Names of stops, such as "renders/Chorus 1". */
    drops: z.array(text).optional(),
  }),
] as const

const lock = z.strictObject({
  ...said,
  type: z.literal('lock'),
  /** Names of stops, such as "renders/Chorus 1". */
  locks: z.array(text).min(1),
  /** What holds from now on, in words. */
  holds: z.array(text),
  version: text.nullable(),
  unchanged,
})

const proposal = z.strictObject({
  ...said,
  type: z.literal('proposal'),
  element: text,
  scenes,
  recommends: text,
  asks: text,
})

const decision = z.strictObject({
  ...said,
  type: z.literal('decision'),
  element: text,
  /** The number of the proposal, or null if there was none. */
  proposal: number.nullable(),
  decided: text,
  turnedDown: z.array(text),
  unchanged,
})

const answer = z.strictObject({
  ...said,
  type: z.literal('answer'),
  /** Its name, such as "choruses-build". */
  agreement: policyName,
  question: text,
  answer: text,
})

const exception = z.strictObject({
  ...said,
  type: z.literal('exception'),
  /** Its name, such as "choruses-build". */
  agreement: policyName,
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
  /** Its name, such as "choruses-build". */
  agreement: policyName,
  in: z.enum(['project', 'video']),
  /** The text of its file from now on, or null if it is left out. */
  after: z.string().nullable(),
})

/** An entry as a person writes it. */
const writtenShape = z.discriminatedUnion('type', [
  ...plain,
  lock,
  proposal,
  decision,
  answer,
  exception,
  change,
])

/** The numbers of the exceptions that let an entry through. */
const using = { uses: z.array(number).min(1).optional() }

/** The same with what the tool fills in. */
const newEntryShape = z.discriminatedUnion('type', [
  ...plain,
  /** Why each of those that were examined and stay still fits. */
  lock.extend({ ...using, fits: z.record(z.string(), text).optional() }),
  proposal.extend(using),
  decision.extend(using),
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
  agreements: z.record(policyName, z.string()),
  entries: z.array(z.unknown()),
})

/** Each of several types without some of its fields. */
export type Without<Whole, Keys extends PropertyKey> = Whole extends unknown
  ? Omit<Whole, Keys>
  : never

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
  const entry = readShape(writtenShape, value, file)
  if (entry.heard === 'review') {
    throw new Error(
      `${file} says "heard": "review". Only the page of the review writes that, when the director presses a button there. Use "chat" for what was said in the chat`
    )
  }
  return entry
}
