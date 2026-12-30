/** One policy: what it says, and how it is read. */
import { createHash } from 'node:crypto'
import { basename } from 'node:path'
import { errorMessage } from '@videocontrol/video-core'
import { parse } from 'yaml'
import { z } from 'zod'
import { readShape } from './shape'

export const STAGES = [
  'kickoff',
  'discovery',
  'direction',
  'making',
  'rest',
] as const
export type Stage = (typeof STAGES)[number]

/** The checks that a policy can have behind it. */
export const GUARDS = [
  'lock-after-first-part',
  'propose-elements',
  'change-fits-stage',
  'write-before-doing',
] as const
export type GuardName = (typeof GUARDS)[number]

/** The name of a policy, which is also that of its file. */
export const policyName = z
  .string()
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    'must have only small letters, digits and single hyphens, such as "choruses-build"'
  )

const questionShape = z.strictObject({ id: z.string(), ask: z.string() })

const headerShape = z.strictObject({
  name: policyName,
  title: z.string(),
  kind: z.enum(['process', 'creative']),
  stages: z.array(z.enum(STAGES)).min(1),
  from: z
    .string()
    .regex(/^standard [1-9]\d*$/, 'must be like "standard 1"')
    .transform((text) => Number(text.split(' ')[1]))
    .optional(),
  questions: z.array(questionShape).default([]),
  guard: z.enum(GUARDS).optional(),
  settings: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .default({}),
})

export interface Question {
  id: string
  ask: string
}

export interface Policy {
  name: string
  title: string
  kind: 'process' | 'creative'
  stages: readonly Stage[]
  /** The version of the standard set that it was taken from. */
  from?: number
  questions: readonly Question[]
  guard?: GuardName
  settings: Readonly<Record<string, string | number | boolean>>
  /** Undefined if the person had no reason to give, which the file says. */
  intent: string | undefined
  practice: string | undefined
}

export const NO_REASON = 'Nobody gave a reason.'

function readHeader(text: string, file: string): unknown {
  try {
    return parse(text)
  } catch (error) {
    throw new Error(
      `The header of ${file} cannot be read: ${errorMessage(error)}`
    )
  }
}

/** The texts under the headings. */
function readSections(body: string, file: string): Map<string, string> {
  const [before, ...parts] = body.split(/^## +/m)
  if (before.trim() !== '') {
    throw new Error(
      `${file} has text before its first heading, which would be overlooked: "${before.trim().split('\n')[0]}"`
    )
  }
  const sections = new Map<string, string>()
  for (const part of parts) {
    const [heading, ...lines] = part.split('\n')
    const name = heading.trim()
    if (name !== 'Intent' && name !== 'In practice') {
      throw new Error(
        `${file} has the heading "${name}". It can only have "Intent" and "In practice"`
      )
    }
    if (sections.has(name)) {
      throw new Error(`${file} has the heading "${name}" twice`)
    }
    sections.set(name, lines.join('\n').trim())
  }
  return sections
}

/** Reads a policy from the text of its file. */
export function readPolicy(text: string, file: string): Policy {
  const parts = /^---\n([^]*?)\n---(?:\n([^]*))?$/.exec(
    text.replaceAll('\r\n', '\n')
  )
  if (!parts) {
    throw new Error(`${file} needs a header between two lines of ---`)
  }
  const [, header, body = ''] = parts
  const said = readShape(headerShape, readHeader(header, file), file)
  const name = basename(file, '.md')
  if (said.name !== name) {
    throw new Error(
      `${file} calls itself "${said.name}". Its name must be "${name}", like that of the file`
    )
  }
  const ids = said.questions.map(({ id }) => id)
  const twice = ids.find((id, index) => ids.indexOf(id) !== index)
  if (twice !== undefined) {
    throw new Error(`${file} has two questions with the id "${twice}"`)
  }
  const sections = readSections(body, file)
  const intent = sections.get('Intent')
  if (!intent) {
    throw new Error(
      `${file} needs a text under "## Intent". If there is no reason to give, write "${NO_REASON}"`
    )
  }
  return {
    ...said,
    from: said.from,
    guard: said.guard,
    intent: intent === NO_REASON ? undefined : intent,
    practice: sections.get('In practice') || undefined,
  }
}

export const oneSpace = (text: string): string =>
  text.replace(/\s+/g, ' ').trim()

/** The words of a text, without all that a formatter may change around them. */
const words = (text: string | undefined): string | undefined =>
  text === undefined
    ? undefined
    : oneSpace(
        text
          .replace(/^\s*\d+[.)] /gm, ' ')
          .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
      )

/** Has the keys of all objects in one order, and one space between words. */
function inOrder(_: string, value: unknown): unknown {
  if (typeof value === 'string') return oneSpace(value)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return value
  }
  return Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))
  )
}

/** Stands for what a policy says, however its file is laid out. */
export function fingerprint(policy: Policy): string {
  const said = {
    ...policy,
    intent: words(policy.intent),
    practice: words(policy.practice),
  }
  return createHash('sha256')
    .update(JSON.stringify(said, inOrder))
    .digest('hex')
}
