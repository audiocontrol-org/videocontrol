/** Finds, reads and writes the folders "agreements". */
import { rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { readIfThere, writeJson, writeWhole } from '@videocontrol/command'
import { readRecord, type Entry, type RecordFile } from '@/entries'
import { holding, type Folder } from '@/holding'
import type { State } from '@/order'
import { fingerprint, readPolicy, type Policy } from '@/policy'
import { readPolicies, type StandardSet } from '@/standard'
import { stateOf } from '@/state'

/** A folder with a record, of a video or of a project. */
export interface Place extends Folder {
  folder: string
  /** The path of the record. */
  file: string
  state: State
  /** The text of each policy that is there, by name. */
  texts: ReadonlyMap<string, string>
  /** The last change, if it did not reach its file, by name. */
  unfinished: ReadonlyMap<string, string | null>
  /** Files that do not say what the record knows, by name. */
  byHand: ReadonlyMap<string, 'new' | 'changed' | 'gone'>
}

/** A video with the project that it belongs to, or a project by itself. */
export interface Opened {
  own: Place
  project: Place | undefined
  policies: readonly Policy[]
}

export const agreementsIn = (folder: string): string =>
  join(folder, 'agreements')
const recordPath = (folder: string): string =>
  join(agreementsIn(folder), 'decisions.json')
const policyPath = (folder: string, name: string): string =>
  join(agreementsIn(folder), `${name}.md`)

const printOf = (text: string | null, name: string): string | undefined =>
  text === null ? undefined : fingerprint(readPolicy(text, `${name}.md`))

const lastChange = (
  { entries }: RecordFile,
  name: string
): Entry<'change'> | undefined =>
  entries
    .flatMap((entry) =>
      entry.type === 'change' && entry.agreement === name ? entry : []
    )
    .at(-1)

/** Reads a folder, or gives nothing if nothing was started there. */
export async function readPlace(folder: string): Promise<Place | undefined> {
  const file = recordPath(folder)
  const content = await readIfThere(file)
  if (content === undefined) return undefined
  const record = readRecord(content, file)
  const state = stateOf(record, file)
  const texts = new Map(
    (await readPolicies(agreementsIn(folder))).map(({ policy, text }) => [
      policy.name,
      text,
    ])
  )
  const unfinished = new Map<string, string | null>()
  const byHand = new Map<string, 'new' | 'changed' | 'gone'>()
  for (const name of new Set([
    ...Object.keys(record.agreements),
    ...texts.keys(),
  ])) {
    const known: string | undefined = record.agreements[name]
    const found = printOf(texts.get(name) ?? null, name)
    if (found === known) continue
    // Whoever records the next entry finishes it first, so only the last one
    // can have broken off
    const change = record.entries.at(-1)
    const brokeOff =
      change?.type === 'change' &&
      change.agreement === name &&
      printOf(change.before, name) === found &&
      printOf(change.after, name) === known
    if (!brokeOff) {
      byHand.set(
        name,
        known === undefined ? 'new' : found === undefined ? 'gone' : 'changed'
      )
      continue
    }
    unfinished.set(name, change.after)
    if (change.after === null) texts.delete(name)
    else texts.set(name, change.after)
  }
  const policies = [...texts].map(([name, text]) =>
    readPolicy(text, policyPath(folder, name))
  )
  return { folder, file, record, state, policies, texts, unfinished, byHand }
}

/** The project whose folder lies above, if there is one. */
export async function findProject(folder: string): Promise<Place | undefined> {
  const parent = dirname(folder)
  if (parent === folder) return undefined
  const place = await readPlace(parent)
  return place?.record.kind === 'project' ? place : findProject(parent)
}

export async function open(folder: string): Promise<Opened> {
  const own = await readPlace(folder)
  if (!own) {
    throw new Error(
      `Nothing was started in ${folder}. "videocontrol-project init" starts a video there`
    )
  }
  if (own.record.kind === 'project') {
    return { own, project: own, policies: own.policies }
  }
  const project = await findProject(own.folder)
  return { own, project, policies: holding(own, project) }
}

/** The folder of the opened video. Throws if it is a project of several. */
export function videoFolder({ own }: Opened): string {
  if (own.record.kind === 'video') return own.folder
  throw new Error(
    `${own.folder} is a project of several videos. Name the folder of one video with --in`
  )
}

/**
 * The text that the record knows, before somebody changed the file by hand.
 * Null if there was none.
 */
export function knownText(
  { record, byHand, texts }: Place,
  name: string,
  { process, creative }: StandardSet
): string | null {
  if (!byHand.has(name)) return texts.get(name) ?? null
  const known: string | undefined = record.agreements[name]
  if (known === undefined) return null
  const candidates = [
    lastChange(record, name)?.after ?? null,
    ...[...process, ...creative]
      .filter(({ policy }) => policy.name === name)
      .map(({ text }) => text),
  ]
  const text = candidates.find((one) => printOf(one, name) === known)
  if (typeof text === 'string') return text
  throw new Error(
    `${name}.md was changed by hand, and nobody knows how it was before. Put the earlier file back, and then record the change`
  )
}

const saveRecord = (folder: string, record: RecordFile): Promise<void> =>
  writeJson(recordPath(folder), record)

const savePolicy = (
  folder: string,
  name: string,
  text: string | null
): Promise<void> => {
  const file = policyPath(folder, name)
  return text === null
    ? rm(file, { force: true })
    : writeWhole(file, (unfinished) => writeFile(unfinished, text))
}

/** Starts a record, with these policies beside it. */
export async function startPlace(
  folder: string,
  kind: RecordFile['kind'],
  isOpen: boolean,
  files: StandardSet['process']
): Promise<void> {
  // First looks at all, so that nothing is written if one is in the way
  for (const { policy, text } of files) {
    const file = policyPath(folder, policy.name)
    const there = await readIfThere(file)
    if (there !== undefined && there !== text) {
      throw new Error(`${file} is there already. Move it away first`)
    }
  }
  for (const { policy, text } of files) {
    await savePolicy(folder, policy.name, text)
  }
  const agreements = Object.fromEntries(
    files.map(({ policy }) => [policy.name, fingerprint(policy)])
  )
  await saveRecord(folder, { kind, open: isOpen, agreements, entries: [] })
}

/** Writes the files of changes that broke off. Returns their names. */
export async function finishChanges(place: Place): Promise<readonly string[]> {
  for (const [name, text] of place.unfinished) {
    await savePolicy(place.folder, name, text)
  }
  return [...place.unfinished.keys()]
}

/** Adds an entry, and for a change writes the file of the policy as well. */
export async function addEntry(
  { folder, record }: Place,
  entry: Entry
): Promise<void> {
  const agreements = { ...record.agreements }
  if (entry.type === 'change') {
    const print = printOf(entry.after, entry.agreement)
    if (print === undefined) delete agreements[entry.agreement]
    else agreements[entry.agreement] = print
  }
  // The record first: it has all that is needed to write the other file
  await saveRecord(folder, {
    ...record,
    agreements,
    entries: [...record.entries, entry],
  })
  if (entry.type === 'change') {
    await savePolicy(folder, entry.agreement, entry.after)
  }
}
